/**
 * The signed in person. The first time a phone signs in, the account is
 * linked to the person with that phone (the test accounts, or anyone added
 * before); anyone else signing in for the first time becomes a new person.
 *
 * Signing up takes only an email (or a phone). A verified phone is what lets
 * someone post, make offers and reach other people, so `phoneVerified` says
 * whether they have one yet. A phone belongs to one account only, which is
 * what keeps a ban in place.
 */

import { createRoute, OpenAPIHono, z } from '@hono/zod-openapi';
import { and, desc, eq, isNull, ne } from 'drizzle-orm';
import { hashOf, passwordMatches } from '../accounts';
import { requireAuth, type AuthUser, verify } from '../auth';
import { db } from '../db/client';
import * as t from '../db/schema';
import { dayMonth, paidUntil, settlePasses } from '../passes';
import { isLiveTestAccount, staffOf } from '../staff';
import { ErrorSchema, MeSchema } from '../schemas';
import { MOCK_CODE, smsReady } from '../messages';
import { photoUrl } from '../r2';

export const meRoutes = new OpenAPIHono<{ Variables: { authUser: AuthUser } }>();

const me = createRoute({
  method: 'get',
  path: '/me',
  tags: ['Account'],
  summary: 'The signed in person',
  description:
    'Links the sign in to a person by phone the first time, and makes a new person for a new phone.',
  security: [{ Bearer: [] }],
  middleware: [requireAuth] as const,
  responses: {
    200: { description: 'The signed in person', content: { 'application/json': { schema: MeSchema } } },
    401: { description: 'No valid sign in', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

/** "Tarisai Moyo" as shown: "Tarisai M.". Full names are never shown. */
function shownName(name: string | null): string {
  if (!name) return '';
  const [first, ...rest] = name.split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last.charAt(0).toUpperCase()}.` : first!;
}

type Person = typeof t.people.$inferSelect;

/**
 * Who each sign in is, kept for a few seconds: the app asks for several
 * things at once as someone signs in, and each request starts by finding the
 * person; one lookup now serves them all. Changes to the person here (name,
 * phone) update it at once (`rememberPerson`).
 */
const PERSON_FOR_MS = 15_000;
const people = new Map<string, { at: number; person: Promise<Person> }>();

/** Puts the person as just saved in place of what was kept. */
export function rememberPerson(authUserId: string, person: Person) {
  people.set(authUserId, { at: Date.now(), person: Promise.resolve(withLiveRole(person)) });
}

/** The person as the platform treats them: an account on our test numbers
    (077 000 0001 to 0999), which sign in with the fixed test code, is an
    ordinary user on the live site whatever its role in the database; on
    localhost and previews it keeps its role, for testing. */
export function withLiveRole(person: Person): Person {
  return person.role !== 'user' && isLiveTestAccount(person.phone) ? { ...person, role: 'user' } : person;
}

/**
 * Whether they may post, make offers and add photos: a verified phone, or,
 * until SMS is set up (messages.ts), a verified email, since no one can
 * verify a phone yet. Once SMS works, a phone is needed again.
 */
export function mayAct(person: Person, user: AuthUser): boolean {
  return person.phoneVerifiedAt !== null || (!smsReady && user.emailVerified);
}

/** The person for this sign in, linking or adding them as needed. */
export async function personFor(user: AuthUser): Promise<Person> {
  const kept = people.get(user.id);
  if (kept && Date.now() - kept.at < PERSON_FOR_MS) return kept.person;
  const person = findPerson(user).then(withLiveRole);
  people.set(user.id, { at: Date.now(), person });
  person.catch(() => people.delete(user.id));
  return person;
}

/** "Last seen", noted at most every few minutes, and never waited for. */
const SEEN_EVERY_MS = 5 * 60_000;

async function findPerson(user: AuthUser): Promise<Person> {
  const now = new Date();
  const [linked] = await db.select().from(t.people).where(eq(t.people.authUserId, user.id));
  if (linked) {
    if (!linked.lastSeenAt || now.getTime() - linked.lastSeenAt.getTime() > SEEN_EVERY_MS) {
      void db
        .update(t.people)
        .set({ lastSeenAt: now })
        .where(eq(t.people.id, linked.id))
        .catch(() => undefined);
    }
    return linked;
  }
  if (user.phone) {
    const [byPhone] = await db
      .update(t.people)
      .set({ authUserId: user.id, lastSeenAt: now, phoneVerifiedAt: now })
      .where(and(eq(t.people.phone, user.phone), isNull(t.people.authUserId)))
      .returning();
    if (byPhone) return byPhone;
  }
  // A new person, with the name and place they gave at sign up (empty when
  // they signed up by phone, until asked).
  const [created] = await db
    .insert(t.people)
    .values({
      authUserId: user.id,
      phone: user.phone,
      email: user.email,
      displayName: shownName(user.name),
      location: user.location,
      phoneVerifiedAt: user.phone ? now : null,
      lastSeenAt: now,
    })
    .returning();
  return created!;
}

/** The person as the API returns them, with the stores they belong to. */
async function viewerOut(person: typeof t.people.$inferSelect, user: AuthUser) {
  await settlePasses();
  // Their full name, as they gave it, for the form to change it; only
  // "Tarisai M." is ever shown to others. Read with the stores, at once.
  const [account, rows] = await Promise.all([
    db.select({ name: t.authUsers.name }).from(t.authUsers).where(eq(t.authUsers.id, user.id)).limit(1),
    db
    .select({
      id: t.stores.id,
      slug: t.stores.slug,
      name: t.stores.name,
      role: t.storeMembers.role,
      phone: t.stores.phone,
      verifiedAt: t.stores.verifiedAt,
      logo: t.stores.logo,
      location: t.stores.location,
    })
    .from(t.storeMembers)
    .innerJoin(t.stores, eq(t.stores.id, t.storeMembers.storeId))
    .where(
      and(
        eq(t.storeMembers.personId, person.id),
        isNull(t.storeMembers.removedAt),
        isNull(t.stores.closedAt),
      ),
    ),
  ]);
  // An account made by phone may have no full name kept: then the first
  // name shown, and the surname for them to fill in.
  const given = account[0]?.name.trim();
  const [first = '', ...rest] = (given || person.displayName).split(/\s+/);
  const surname = given ? rest.join(' ') : '';
  const [ban] =
    person.standing === 'banned'
      ? await db
          .select({ id: t.moderationActions.id })
          .from(t.moderationActions)
          .where(
            and(
              eq(t.moderationActions.personId, person.id),
              eq(t.moderationActions.kind, 'ban'),
              isNull(t.moderationActions.reversedAt),
            ),
          )
          .orderBy(desc(t.moderationActions.createdAt))
          .limit(1)
      : [];
  return {
    id: person.id,
    displayName: person.displayName,
    firstName: first,
    surname,
    ...(person.location ? { location: person.location } : {}),
    ...(person.photo ? { photo: photoUrl(person.photo) } : {}),
    phone: person.phone ?? undefined,
    phoneVerified: person.phoneVerifiedAt !== null,
    mayAct: mayAct(person, user),
    role: person.role,
    staff: await staffOf(person),
    standing: person.standing,
    ...(ban ? { banActionId: ban.id } : {}),
    stores: await Promise.all(
      rows.map(async ({ phone, verifiedAt, logo, ...store }) => {
        const [until, [waiting]] = await Promise.all([
          paidUntil(store.id),
          db
            .select({ id: t.verificationRequests.id })
            .from(t.verificationRequests)
            .where(and(eq(t.verificationRequests.storeId, store.id), eq(t.verificationRequests.state, 'pending')))
            .limit(1),
        ]);
        return {
          ...store,
          verified: verifiedAt !== null,
          verifyPending: Boolean(waiting),
          ...(logo ? { logo: photoUrl(logo) } : {}),
          ...(until ? { paidUntil: dayMonth(until) } : {}),
          // Only its owner sees it here; buyers get it through Show contact.
          ...(phone && store.role === 'owner' ? { phone: `0${phone.slice(4, 6)} ${phone.slice(6, 9)} ${phone.slice(9)}` } : {}),
        };
      }),
    ),
  };
}

/**
 * The signed in person as GET /api/me gives them, for a page the web app
 * draws on the server: from the request's sign in cookie, or null for a
 * guest (or a sign in that has ended).
 */
export async function viewerForCookie(cookie: string) {
  const user = await verify(new Request('http://localhost/api/me', { headers: { cookie } }));
  if (!user) return null;
  // The sign in's own id too: the browser notes it as the account signed in.
  return { authUserId: user.id, viewer: await viewerOut(await personFor(user), user) };
}

meRoutes.openapi(me, async (c) => {
  const person = await personFor(c.get('authUser'));
  return c.json(await viewerOut(person, c.get('authUser')), 200);
});

const name = createRoute({
  method: 'patch',
  path: '/me',
  tags: ['Account'],
  summary: 'Change your name and area',
  description:
    'Your first name and surname (shown as first name and surname initial), and, when given, your neighbourhood and town.',
  security: [{ Bearer: [] }],
  middleware: [requireAuth] as const,
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            firstName: z.string().trim().min(1, 'Enter your first name').max(50),
            surname: z.string().trim().min(1, 'Enter your surname').max(50),
            area: z.string().trim().min(1, 'Enter your neighbourhood').max(60).optional(),
            town: z.string().trim().min(1).max(60).optional(),
          }),
        },
      },
    },
  },
  responses: {
    200: { description: 'The signed in person', content: { 'application/json': { schema: MeSchema } } },
    401: { description: 'No valid sign in', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

meRoutes.openapi(name, async (c) => {
  const { firstName, surname, area, town } = c.req.valid('json');
  const person = await personFor(c.get('authUser'));
  const fullName = `${firstName} ${surname}`;
  const location = area && town ? `${area}, ${town}` : undefined;
  const [[updated]] = await Promise.all([
    db
      .update(t.people)
      .set({ displayName: shownName(fullName), ...(location ? { location } : {}) })
      .where(eq(t.people.id, person.id))
      .returning(),
    db
      .update(t.authUsers)
      .set({ name: fullName, ...(location ? { location } : {}), updatedAt: new Date() })
      .where(eq(t.authUsers.id, c.get('authUser').id)),
  ]);
  rememberPerson(c.get('authUser').id, updated!);
  return c.json(await viewerOut(updated!, c.get('authUser')), 200);
});

/** A Zimbabwe mobile number as +263771234567, or null when it is not one. */
function toPhone(typed: string): string | null {
  const digits = typed.replace(/\D/g, '');
  const local = digits.startsWith('263') ? digits.slice(3) : digits.startsWith('0') ? digits.slice(1) : digits;
  return /^7\d{8}$/.test(local) ? `+263${local}` : null;
}

const phone = createRoute({
  method: 'post',
  path: '/me/phone',
  tags: ['Account'],
  summary: 'Verify your phone',
  description: `Saves the phone as verified. While SMS is not set up no code is sent and the code is always ${MOCK_CODE}. A phone belongs to one account only.`,
  security: [{ Bearer: [] }],
  middleware: [requireAuth] as const,
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            phone: z.string().openapi({ example: '0771234567' }),
            code: z.string().trim().openapi({ example: MOCK_CODE }),
          }),
        },
      },
    },
  },
  responses: {
    200: { description: 'The signed in person', content: { 'application/json': { schema: MeSchema } } },
    400: { description: 'Not a number, or the wrong code', content: { 'application/json': { schema: ErrorSchema } } },
    401: { description: 'No valid sign in', content: { 'application/json': { schema: ErrorSchema } } },
    409: { description: 'The phone is on another account', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

meRoutes.openapi(phone, async (c) => {
  const body = c.req.valid('json');
  const number = toPhone(body.phone);
  if (!number) return c.json({ error: 'Enter a Zimbabwe mobile number, like 077 123 4567.' }, 400);
  if (body.code !== MOCK_CODE) return c.json({ error: 'That code is not right.' }, 400);
  const user = c.get('authUser');
  const person = await personFor(user);
  const taken = 'That number is already on another account.';
  const [other] = await db.select({ id: t.people.id }).from(t.people).where(eq(t.people.phone, number));
  if (other && other.id !== person.id) return c.json({ error: taken }, 409);
  // On the sign in too, so they can also sign in with it.
  const [onAnother] = await db
    .select({ id: t.authUsers.id })
    .from(t.authUsers)
    .where(and(eq(t.authUsers.phoneNumber, number), ne(t.authUsers.id, user.id)));
  if (onAnother) return c.json({ error: taken }, 409);
  await db
    .update(t.authUsers)
    .set({ phoneNumber: number, phoneNumberVerified: true, updatedAt: new Date() })
    .where(eq(t.authUsers.id, user.id));
  const [updated] = await db
    .update(t.people)
    .set({ phone: number, phoneVerifiedAt: new Date() })
    .where(eq(t.people.id, person.id))
    .returning();
  rememberPerson(user.id, updated!);
  return c.json(await viewerOut(updated!, c.get('authUser')), 200);
});

const password = createRoute({
  method: 'put',
  path: '/me/password',
  tags: ['Account'],
  summary: 'Set the password you sign in with',
  description:
    'For Settings. Someone who joined by phone sets their first password here; anyone else changes theirs.',
  security: [{ Bearer: [] }],
  middleware: [requireAuth] as const,
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            password: z.string().min(8, 'Choose a longer password, at least 8 characters.').max(200),
            /** Needed when they have a password already (Hillary,
                2026-12-22): a phone left signed in cannot take the
                account. */
            currentPassword: z.string().max(200).optional(),
          }),
        },
      },
    },
  },
  responses: {
    200: { description: 'Saved', content: { 'application/json': { schema: z.object({ ok: z.boolean() }) } } },
    400: {
      description: 'Too short a password, or the current one not right',
      content: { 'application/json': { schema: ErrorSchema } },
    },
    401: { description: 'No valid sign in', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

const hasPassword = createRoute({
  method: 'get',
  path: '/me/password',
  tags: ['Account'],
  summary: 'Whether you have a password',
  description: 'For Settings: whether changing it asks for the current one.',
  security: [{ Bearer: [] }],
  middleware: [requireAuth] as const,
  responses: {
    200: { description: 'Whether it is set', content: { 'application/json': { schema: z.object({ set: z.boolean() }) } } },
    401: { description: 'No valid sign in', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

meRoutes.openapi(hasPassword, async (c) => {
  const user = c.get('authUser');
  const [held] = await db
    .select({ password: t.authAccounts.password })
    .from(t.authAccounts)
    .where(and(eq(t.authAccounts.userId, user.id), eq(t.authAccounts.providerId, 'credential')));
  return c.json({ set: Boolean(held?.password) }, 200);
});

meRoutes.openapi(password, async (c) => {
  const user = c.get('authUser');
  const body = c.req.valid('json');
  const mine = and(eq(t.authAccounts.userId, user.id), eq(t.authAccounts.providerId, 'credential'));
  const [held] = await db.select({ password: t.authAccounts.password }).from(t.authAccounts).where(mine);
  if (held?.password) {
    const right = body.currentPassword ? await passwordMatches(held.password, body.currentPassword) : false;
    if (!right) return c.json({ error: 'Your current password is not right.' }, 400);
  }
  const hash = await hashOf(body.password);
  const [changed] = await db
    .update(t.authAccounts)
    .set({ password: hash, updatedAt: new Date() })
    .where(mine)
    .returning({ id: t.authAccounts.id });
  // Joined by phone: their first password.
  if (!changed) {
    await db.insert(t.authAccounts).values({
      id: crypto.randomUUID(),
      userId: user.id,
      accountId: user.id,
      providerId: 'credential',
      password: hash,
    });
  }
  return c.json({ ok: true }, 200);
});
