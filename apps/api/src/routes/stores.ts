/**
 * Stores: a store's public page, and opening one. A store is something a
 * person opens and runs from their account (docs/product/
 * accounts-and-stores.md); the one who opens it is its owner.
 */

import { createRoute, OpenAPIHono, z } from '@hono/zod-openapi';
import { and, count, eq, isNull, notInArray } from 'drizzle-orm';
import { requireAuth, type AuthUser } from '../auth';
import { db } from '../db/client';
import * as t from '../db/schema';
import { loadListings } from '../listings';
import { buyPass, dayMonth, paidUntil, PASSES, settlePasses } from '../passes';
import { notify } from './notifications';
import { isMember, roleIn } from './post';
import { ErrorSchema, ListingSchema, StoreSchema } from '../schemas';
import { personFor } from './me';
import { readPhoto } from './uploads';
import { deletePhotos, photoUrl, photosReady, putPhoto } from '../r2';

export const storeRoutes = new OpenAPIHono<{ Variables: { authUser: AuthUser } }>();

const bySlug = createRoute({
  method: 'get',
  path: '/stores/{slug}',
  tags: ['Stores'],
  summary: 'Get a store',
  description: 'The store page, with its live listings. Closed stores are not found.',
  request: {
    params: z.object({
      slug: z.string().openapi({ example: 'kopje-computers' }),
    }),
  },
  responses: {
    200: {
      description: 'The store',
      content: { 'application/json': { schema: StoreSchema } },
    },
    404: {
      description: 'No such store',
      content: { 'application/json': { schema: ErrorSchema } },
    },
  },
});

/** How long a store's old name shows after a rename (decision P36). */
const RENAME_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/** A store's page: who they are, their trust numbers and live listings.
    Undefined for a closed or unknown store. */
export async function storeBySlug(slug: string) {
  await settlePasses();
  const [store] = await db
    .select()
    .from(t.stores)
    .where(and(eq(t.stores.slug, slug), isNull(t.stores.closedAt)));
  if (!store) return undefined;

  const listings = await loadListings(
    and(eq(t.listings.storeId, store.id), eq(t.listings.status, 'live')),
  );

  // Deals both sides confirmed, on anything the store has listed.
  const [deals] = await db
    .select({ n: count() })
    .from(t.dealChecks)
    .innerJoin(t.listings, eq(t.listings.id, t.dealChecks.listingId))
    .where(and(eq(t.listings.storeId, store.id), eq(t.dealChecks.state, 'confirmed')));

  return {
    id: store.id,
    slug: store.slug,
    name: store.name,
    initials: store.initials,
    ...(store.logo ? { logo: photoUrl(store.logo) } : {}),
    description: store.description,
    location: store.location,
    openingHours: store.openingHours,
    categories: store.categories,
    // Shown as "formerly …" for 30 days after a rename.
    formerName:
      store.formerName && store.renamedAt && Date.now() - store.renamedAt.getTime() < RENAME_DAYS * DAY_MS
        ? store.formerName
        : undefined,
    verified: store.verifiedAt !== null,
    stockCount: listings.filter((l) => l.type === 'sale' || l.type === 'swap').length,
    confirmedDeals: deals?.n ?? 0,
    // Not measured yet: "< 1h" until reply times are.
    replyHours: 1,
    joinedAt: store.createdAt.toISOString().slice(0, 10),
    listings,
  };
}

storeRoutes.openapi(bySlug, async (c) => {
  const { slug } = c.req.valid('param');
  const store = await storeBySlug(slug);
  if (!store) return c.json({ error: 'Store not found' }, 404);
  return c.json(store, 200);
});

/** Every open store's address, for building their pages ahead. */
export async function storeSlugs(): Promise<string[]> {
  const rows = await db.select({ slug: t.stores.slug }).from(t.stores).where(isNull(t.stores.closedAt));
  return rows.map((row) => row.slug);
}

/* --- opening one ---------------------------------------------------------- */

/** "Kopje Computers" → "KC"; "Samora" → "SA". */
function initialsOf(name: string): string {
  const words = name.split(/\s+/).filter((word) => /[a-z0-9]/i.test(word));
  const letters =
    words.length > 1 ? `${words[0]![0]}${words[1]![0]}` : (words[0] ?? 'ST').slice(0, 2);
  return letters.toUpperCase();
}

/** A category a store can say it sells. */
const StoreCategory = z.enum(['phones', 'laptops', 'desktops', 'consoles', 'parts', 'accessories', 'other']);

const open = createRoute({
  method: 'post',
  path: '/stores',
  tags: ['Stores'],
  summary: 'Open a store',
  description:
    'A person opens a store from their account and becomes its owner. It starts as a free store: up to 5 live listings for sale or swap. A person can own up to 3 stores. Its phone number, description and opening hours can be given now or later (Change the store’s details); its logo is uploaded once it is open.',
  security: [{ Bearer: [] }],
  middleware: [requireAuth] as const,
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            name: z.string().trim().min(2, 'Give the store a name').max(60),
            location: z.string().trim().min(2, 'Say where the store is').max(100),
            /** What it sells: at least one, its page's tabs. */
            categories: z.array(StoreCategory).min(1, 'Choose what the store sells').max(7),
            /** "077 123 4567"; empty or left out to use the owner's number. */
            phone: z.string().trim().max(20).optional(),
            description: z.string().trim().max(300).optional(),
            openingHours: z.string().trim().max(80).optional(),
          }),
        },
      },
    },
  },
  responses: {
    201: {
      description: 'Opened',
      content: { 'application/json': { schema: z.object({ id: z.string(), slug: z.string() }) } },
    },
    400: { description: 'Something is missing', content: { 'application/json': { schema: ErrorSchema } } },
    401: { description: 'No valid sign in', content: { 'application/json': { schema: ErrorSchema } } },
    403: { description: 'Already owns 3 stores', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

storeRoutes.openapi(open, async (c) => {
  const { name, location, categories, phone: phoneTyped, description, openingHours } = c.req.valid('json');
  // A number that is not one: said before anything is made.
  const phone = phoneTyped ? toPhone(phoneTyped) : null;
  if (phoneTyped && phone === null) {
    return c.json({ error: 'Enter a Zimbabwe mobile number, like 077 123 4567.' }, 400);
  }
  const person = await personFor(c.get('authUser'));
  const [owned] = await db
    .select({ n: count() })
    .from(t.storeMembers)
    .innerJoin(t.stores, eq(t.stores.id, t.storeMembers.storeId))
    .where(
      and(
        eq(t.storeMembers.personId, person.id),
        eq(t.storeMembers.role, 'owner'),
        isNull(t.storeMembers.removedAt),
        isNull(t.stores.closedAt),
      ),
    );
  if ((owned?.n ?? 0) >= 3) return c.json({ error: 'A person can own up to 3 stores.' }, 403);

  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'store';
  const [taken] = await db.select({ id: t.stores.id }).from(t.stores).where(eq(t.stores.slug, base));
  // "new" is the Open a store page's own address.
  const slug = taken || base === 'new' ? `${base}-${crypto.randomUUID().slice(0, 4)}` : base;

  const made = await db.transaction(async (tx) => {
    const [store] = await tx
      .insert(t.stores)
      .values({
        slug,
        name,
        initials: initialsOf(name),
        location,
        categories: [...new Set(categories)],
        ...(phone ? { phone } : {}),
        ...(description ? { description } : {}),
        ...(openingHours ? { openingHours } : {}),
      })
      .returning({ id: t.stores.id, slug: t.stores.slug });
    await tx.insert(t.storeMembers).values({ storeId: store!.id, personId: person.id, role: 'owner' });
    return store!;
  });
  return c.json(made, 201);
});

/* --- store passes ---------------------------------------------------------- */

const pass = createRoute({
  method: 'post',
  path: '/stores/{id}/passes',
  tags: ['Stores'],
  summary: 'Buy a store pass',
  description:
    'The store owner buys a pass: day ($1), week ($5) or month ($15). While a pass covers now the store has no listing limit, the Store console and lead alerts. Bought while one runs, it starts where that ends. Every listing paused when the last pass ended goes live again. A test payment, recorded as paid at once, until Paynow is set up.',
  security: [{ Bearer: [] }],
  middleware: [requireAuth] as const,
  request: {
    params: z.object({ id: z.string() }),
    body: {
      content: {
        'application/json': {
          schema: z.object({ kind: z.enum(['day', 'week', 'month']) }),
        },
      },
    },
  },
  responses: {
    201: {
      description: 'Paid',
      content: {
        'application/json': {
          schema: z.object({
            endsAt: z.string(),
            /** "10 Nov" */
            endsLabel: z.string(),
            amount: z.number(),
            /** Listings paused by the last lapse, live again. */
            restored: z.number(),
          }),
        },
      },
    },
    401: { description: 'No valid sign in', content: { 'application/json': { schema: ErrorSchema } } },
    403: { description: 'Not the store\'s owner', content: { 'application/json': { schema: ErrorSchema } } },
    404: { description: 'No such store', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

storeRoutes.openapi(pass, async (c) => {
  const { id } = c.req.valid('param');
  const { kind } = c.req.valid('json');
  const person = await personFor(c.get('authUser'));
  const [store] = await db
    .select({ id: t.stores.id })
    .from(t.stores)
    .where(and(eq(t.stores.id, id), isNull(t.stores.closedAt)));
  if (!store) return c.json({ error: 'Store not found' }, 404);
  const [owner] = await db
    .select({ personId: t.storeMembers.personId })
    .from(t.storeMembers)
    .where(
      and(
        eq(t.storeMembers.storeId, id),
        eq(t.storeMembers.personId, person.id),
        eq(t.storeMembers.role, 'owner'),
        isNull(t.storeMembers.removedAt),
      ),
    );
  if (!owner) return c.json({ error: 'Only the store\'s owner can buy its pass.' }, 403);

  const { endsAt, restored } = await buyPass(person.id, id, kind);
  return c.json(
    { endsAt: endsAt.toISOString(), endsLabel: dayMonth(endsAt), amount: PASSES[kind].price, restored },
    201,
  );
});

/* --- the Store console's stock -------------------------------------------- */

const stock = createRoute({
  method: 'get',
  path: '/stores/{id}/stock',
  tags: ['Stores'],
  summary: 'A store\'s stock',
  description:
    'Everything the store has listed and not deleted, in every state, newest first, for the Store console. Its owner and staff only, while a store pass covers now.',
  security: [{ Bearer: [] }],
  middleware: [requireAuth] as const,
  request: { params: z.object({ id: z.string() }) },
  responses: {
    200: {
      description: 'The stock',
      content: {
        'application/json': {
          schema: z.object({
            /** "26 Nov": when the store's paid time ends. */
            paidUntil: z.string(),
            listings: z.array(ListingSchema),
          }),
        },
      },
    },
    401: { description: 'No valid sign in', content: { 'application/json': { schema: ErrorSchema } } },
    402: { description: 'No store pass covers now', content: { 'application/json': { schema: ErrorSchema } } },
    403: { description: 'Not the store\'s owner or staff', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

storeRoutes.openapi(stock, async (c) => {
  const { id } = c.req.valid('param');
  const person = await personFor(c.get('authUser'));
  if (!(await isMember(person.id, id))) {
    return c.json({ error: 'Only the store\'s owner and staff can see its stock here.' }, 403);
  }
  await settlePasses();
  const until = await paidUntil(id);
  if (!until) return c.json({ error: 'The Store console needs a store pass.', code: 'pass' }, 402);
  const listings = await loadListings(
    and(eq(t.listings.storeId, id), notInArray(t.listings.status, ['withdrawn', 'removed'])),
    500,
  );
  return c.json({ paidUntil: dayMonth(until), listings }, 200);
});

/* --- owner and staff ------------------------------------------------------- */

/*
 * Two roles (docs/product/accounts-and-stores.md): the owner can do
 * everything; staff do stock, offers and leads, not payments, verification,
 * staff or settings. Staff sign in with their own person accounts: the owner
 * adds them by phone number and removes them in one tap.
 */

const Member = z
  .object({
    personId: z.string(),
    name: z.string(),
    /** As written in Zimbabwe: 077 123 4567. */
    phone: z.string().optional(),
    role: z.enum(['owner', 'staff']),
    /** "28 Oct": when they joined the store. */
    since: z.string(),
  })
  .openapi('StoreMember');

/** +263771234567 as people write it: 077 123 4567. */
const shownPhone = (phone: string) => {
  const local = phone.slice(4);
  return `0${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5)}`;
};

/** A Zimbabwe mobile number as +263771234567, or null when it is not one. */
function toPhone(typed: string): string | null {
  const digits = typed.replace(/\D/g, '');
  const local = digits.startsWith('263') ? digits.slice(3) : digits.startsWith('0') ? digits.slice(1) : digits;
  return /^7\d{8}$/.test(local) ? `+263${local}` : null;
}

async function membersOf(storeId: string) {
  const rows = await db
    .select({
      personId: t.people.id,
      name: t.people.displayName,
      phone: t.people.phone,
      role: t.storeMembers.role,
      addedAt: t.storeMembers.addedAt,
    })
    .from(t.storeMembers)
    .innerJoin(t.people, eq(t.people.id, t.storeMembers.personId))
    .where(and(eq(t.storeMembers.storeId, storeId), isNull(t.storeMembers.removedAt)))
    .orderBy(t.storeMembers.addedAt);
  // The owner first, then staff in the order they were added.
  return rows
    .sort((a, b) => (a.role === b.role ? 0 : a.role === 'owner' ? -1 : 1))
    .map((row) => ({
      personId: row.personId,
      name: row.name || 'New member',
      phone: row.phone ? shownPhone(row.phone) : undefined,
      role: row.role,
      since: dayMonth(row.addedAt),
    }));
}

const memberErrors = {
  401: { description: 'No valid sign in', content: { 'application/json': { schema: ErrorSchema } } },
  403: { description: 'Not allowed', content: { 'application/json': { schema: ErrorSchema } } },
};

const team = createRoute({
  method: 'get',
  path: '/stores/{id}/members',
  tags: ['Stores'],
  summary: 'A store’s owner and staff',
  description: 'For its owner and staff.',
  security: [{ Bearer: [] }],
  middleware: [requireAuth] as const,
  request: { params: z.object({ id: z.string() }) },
  responses: {
    200: { description: 'The owner and staff', content: { 'application/json': { schema: z.object({ members: z.array(Member) }) } } },
    ...memberErrors,
  },
});

storeRoutes.openapi(team, async (c) => {
  const { id } = c.req.valid('param');
  const person = await personFor(c.get('authUser'));
  if (!(await isMember(person.id, id))) return c.json({ error: 'Only the store’s owner and staff can see this.' }, 403);
  return c.json({ members: await membersOf(id) }, 200);
});

const addStaff = createRoute({
  method: 'post',
  path: '/stores/{id}/members',
  tags: ['Stores'],
  summary: 'Add staff by phone number',
  description:
    'The owner only. The number must belong to an account: staff sign in with their own. They are told in their notifications.',
  security: [{ Bearer: [] }],
  middleware: [requireAuth] as const,
  request: {
    params: z.object({ id: z.string() }),
    body: { content: { 'application/json': { schema: z.object({ phone: z.string() }) } } },
  },
  responses: {
    201: { description: 'Added', content: { 'application/json': { schema: z.object({ members: z.array(Member) }) } } },
    400: { description: 'Not a number', content: { 'application/json': { schema: ErrorSchema } } },
    ...memberErrors,
    404: { description: 'No account with that number', content: { 'application/json': { schema: ErrorSchema } } },
    409: { description: 'Already in the store', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

storeRoutes.openapi(addStaff, async (c) => {
  const { id } = c.req.valid('param');
  const person = await personFor(c.get('authUser'));
  if ((await roleIn(person.id, id)) !== 'owner') return c.json({ error: 'Only the store’s owner can add staff.' }, 403);
  const number = toPhone(c.req.valid('json').phone);
  if (!number) return c.json({ error: 'Enter a Zimbabwe mobile number, like 077 123 4567.' }, 400);
  const [them] = await db.select().from(t.people).where(eq(t.people.phone, number));
  if (!them) {
    return c.json({ error: 'No account has that number yet. Ask them to sign up first, then add them.' }, 404);
  }
  const [already] = await db
    .select({ role: t.storeMembers.role, removedAt: t.storeMembers.removedAt })
    .from(t.storeMembers)
    .where(and(eq(t.storeMembers.storeId, id), eq(t.storeMembers.personId, them.id)));
  if (already && already.removedAt === null) {
    return c.json({ error: already.role === 'owner' ? 'That is you, the owner.' : 'They are already staff here.' }, 409);
  }
  if (already) {
    await db
      .update(t.storeMembers)
      .set({ role: 'staff', addedAt: new Date(), removedAt: null })
      .where(and(eq(t.storeMembers.storeId, id), eq(t.storeMembers.personId, them.id)));
  } else {
    await db.insert(t.storeMembers).values({ storeId: id, personId: them.id, role: 'staff' });
  }
  const [store] = await db.select({ name: t.stores.name }).from(t.stores).where(eq(t.stores.id, id));
  await notify(
    them.id,
    'account',
    `${person.displayName || 'The owner'} added you as staff at ${store?.name ?? 'their store'}. Open the Store console from Me.`,
    '/me',
  );
  return c.json({ members: await membersOf(id) }, 201);
});

const removeStaff = createRoute({
  method: 'delete',
  path: '/stores/{id}/members/{personId}',
  tags: ['Stores'],
  summary: 'Remove staff',
  description: 'The owner only. The owner cannot be removed. What they did stays recorded against their name.',
  security: [{ Bearer: [] }],
  middleware: [requireAuth] as const,
  request: { params: z.object({ id: z.string(), personId: z.string() }) },
  responses: {
    200: { description: 'Removed', content: { 'application/json': { schema: z.object({ members: z.array(Member) }) } } },
    ...memberErrors,
  },
});

storeRoutes.openapi(removeStaff, async (c) => {
  const { id, personId } = c.req.valid('param');
  const person = await personFor(c.get('authUser'));
  if ((await roleIn(person.id, id)) !== 'owner') return c.json({ error: 'Only the store’s owner can remove staff.' }, 403);
  await db
    .update(t.storeMembers)
    .set({ removedAt: new Date() })
    .where(
      and(
        eq(t.storeMembers.storeId, id),
        eq(t.storeMembers.personId, personId),
        eq(t.storeMembers.role, 'staff'),
        isNull(t.storeMembers.removedAt),
      ),
    );
  return c.json({ members: await membersOf(id) }, 200);
});

/* --- the store's details ---------------------------------------------------- */

const details = createRoute({
  method: 'patch',
  path: '/stores/{id}',
  tags: ['Stores'],
  summary: 'Change the store’s details',
  description:
    'The owner only: the name, phone number, description, opening hours, area and what it sells (docs/product/accounts-and-stores.md). A new name keeps the old one, shown as "formerly …" for 30 days; renaming again within them keeps the first. An empty phone number means the owner\'s is used. The web address does not change.',
  security: [{ Bearer: [] }],
  middleware: [requireAuth] as const,
  request: {
    params: z.object({ id: z.string() }),
    body: {
      content: {
        'application/json': {
          schema: z.object({
            name: z.string().trim().min(2, 'Enter the store’s name').max(60).optional(),
            /** "077 123 4567"; empty to use the owner's number. */
            phone: z.string().trim().max(20).optional(),
            description: z.string().trim().max(300).optional(),
            openingHours: z.string().trim().max(80).optional(),
            location: z.string().trim().min(2, 'Say where the store is').max(100).optional(),
            /** What it sells: its page's tabs. */
            categories: z.array(StoreCategory).min(1, 'Choose what the store sells').max(7).optional(),
          }),
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Saved',
      content: { 'application/json': { schema: z.object({ slug: z.string() }) } },
    },
    400: { description: 'Something is wrong with it', content: { 'application/json': { schema: ErrorSchema } } },
    404: { description: 'No such store', content: { 'application/json': { schema: ErrorSchema } } },
    ...memberErrors,
  },
});

storeRoutes.openapi(details, async (c) => {
  const { id } = c.req.valid('param');
  const body = c.req.valid('json');
  const person = await personFor(c.get('authUser'));
  if ((await roleIn(person.id, id)) !== 'owner') {
    return c.json({ error: 'Only the store’s owner can change its details.' }, 403);
  }
  let phone: string | null | undefined;
  if (body.phone !== undefined) {
    phone = body.phone ? toPhone(body.phone) : null;
    if (phone === null && body.phone) {
      return c.json({ error: 'Enter a Zimbabwe mobile number, like 077 123 4567.' }, 400);
    }
  }
  const [store] = await db.select().from(t.stores).where(eq(t.stores.id, id));
  if (!store) return c.json({ error: 'That store is not there any more.' }, 404);
  // A new name: the old one is kept for 30 days, the first one while a
  // rename is still showing. Back to that old name, nothing is shown.
  let rename = {};
  if (body.name && body.name !== store.name) {
    const showing =
      store.formerName && store.renamedAt && Date.now() - store.renamedAt.getTime() < RENAME_DAYS * DAY_MS;
    const former = showing ? store.formerName! : store.name;
    rename =
      former === body.name
        ? { name: body.name, initials: initialsOf(body.name), formerName: null, renamedAt: null }
        : { name: body.name, initials: initialsOf(body.name), formerName: former, renamedAt: new Date() };
    // A new name pauses Verified store until it is checked again (P36).
    if (store.verifiedAt) rename = { ...rename, verifiedAt: null };
  }
  const [saved] = await db
    .update(t.stores)
    .set({
      ...rename,
      ...(phone !== undefined ? { phone } : {}),
      ...(body.description !== undefined ? { description: body.description } : {}),
      ...(body.openingHours !== undefined ? { openingHours: body.openingHours } : {}),
      ...(body.location !== undefined ? { location: body.location } : {}),
      ...(body.categories !== undefined ? { categories: [...new Set(body.categories)] } : {}),
    })
    .where(eq(t.stores.id, id))
    .returning({ slug: t.stores.slug });
  return c.json({ slug: saved!.slug }, 200);
});

/* --- closing it ------------------------------------------------------------- */

const close = createRoute({
  method: 'post',
  path: '/stores/{id}/close',
  tags: ['Stores'],
  summary: 'Close the store',
  description:
    'The owner only. Its page comes down, its listings close for everyone, staff lose access and any pass time left goes. The owner carries on as a person, with their own listings as they were (docs/product/accounts-and-stores.md).',
  security: [{ Bearer: [] }],
  middleware: [requireAuth] as const,
  request: { params: z.object({ id: z.string() }) },
  responses: {
    200: {
      description: 'Closed',
      content: { 'application/json': { schema: z.object({ slug: z.string(), closedListings: z.number().int() }) } },
    },
    ...memberErrors,
  },
});

storeRoutes.openapi(close, async (c) => {
  const { id } = c.req.valid('param');
  const person = await personFor(c.get('authUser'));
  if ((await roleIn(person.id, id)) !== 'owner') {
    return c.json({ error: 'Only the store’s owner can close it.' }, 403);
  }
  const now = new Date();
  const done = await db.transaction(async (tx) => {
    const [store] = await tx
      .update(t.stores)
      .set({ closedAt: now })
      .where(and(eq(t.stores.id, id), isNull(t.stores.closedAt)))
      .returning({ slug: t.stores.slug });
    // Its listings close with it: off every page, kept on record.
    const closed = await tx
      .update(t.listings)
      .set({ status: 'withdrawn', updatedAt: now })
      .where(and(eq(t.listings.storeId, id), notInArray(t.listings.status, ['withdrawn', 'removed'])))
      .returning({ id: t.listings.id });
    return { slug: store?.slug ?? '', closedListings: closed.length };
  });
  return c.json(done, 200);
});

/* --- its logo ------------------------------------------------------------- */

const LogoAnswer = z.object({ logo: z.string().nullable() });

const setLogo = createRoute({
  method: 'put',
  path: '/stores/{id}/logo',
  tags: ['Stores'],
  summary: 'Set a store\'s logo',
  description:
    'The owner only: one photo as the form field `photo` (JPEG, PNG or WebP, up to 3 MB), kept on R2 and shown in place of the store\'s initials. The logo before it is deleted.',
  security: [{ Bearer: [] }],
  middleware: [requireAuth] as const,
  request: {
    params: z.object({ id: z.string() }),
    body: {
      content: {
        'multipart/form-data': {
          schema: z.object({ photo: z.any().openapi({ type: 'string', format: 'binary' }) }),
        },
      },
    },
  },
  responses: {
    200: { description: 'Saved', content: { 'application/json': { schema: LogoAnswer } } },
    400: { description: 'Not a photo we can use', content: { 'application/json': { schema: ErrorSchema } } },
    401: { description: 'No valid sign in', content: { 'application/json': { schema: ErrorSchema } } },
    403: { description: 'Not the store\'s owner', content: { 'application/json': { schema: ErrorSchema } } },
    503: { description: 'Photos are not set up yet', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

storeRoutes.openapi(setLogo, async (c) => {
  if (!photosReady) return c.json({ error: 'Photos are not set up yet.' }, 503);
  const { id } = c.req.valid('param');
  const person = await personFor(c.get('authUser'));
  if ((await roleIn(person.id, id)) !== 'owner') {
    return c.json({ error: 'Only the store’s owner can change its logo.' }, 403);
  }
  const photo = await readPhoto(await c.req.parseBody());
  if ('error' in photo) return c.json({ error: photo.error }, 400);
  const key = `stores/${id}/logo/${crypto.randomUUID()}.${photo.ext}`;
  await putPhoto(key, photo.body, photo.type);
  const [before] = await db.select({ logo: t.stores.logo }).from(t.stores).where(eq(t.stores.id, id));
  await db.update(t.stores).set({ logo: key }).where(eq(t.stores.id, id));
  if (before?.logo) void deletePhotos([before.logo]);
  return c.json({ logo: photoUrl(key) }, 200);
});

const dropLogo = createRoute({
  method: 'delete',
  path: '/stores/{id}/logo',
  tags: ['Stores'],
  summary: 'Remove a store\'s logo',
  description: 'The owner only: its initials show again, and the logo is deleted from R2.',
  security: [{ Bearer: [] }],
  middleware: [requireAuth] as const,
  request: { params: z.object({ id: z.string() }) },
  responses: {
    200: { description: 'Removed', content: { 'application/json': { schema: LogoAnswer } } },
    401: { description: 'No valid sign in', content: { 'application/json': { schema: ErrorSchema } } },
    403: { description: 'Not the store\'s owner', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

storeRoutes.openapi(dropLogo, async (c) => {
  const { id } = c.req.valid('param');
  const person = await personFor(c.get('authUser'));
  if ((await roleIn(person.id, id)) !== 'owner') {
    return c.json({ error: 'Only the store’s owner can change its logo.' }, 403);
  }
  const [before] = await db.select({ logo: t.stores.logo }).from(t.stores).where(eq(t.stores.id, id));
  await db.update(t.stores).set({ logo: null }).where(eq(t.stores.id, id));
  if (before?.logo) void deletePhotos([before.logo]);
  return c.json({ logo: null }, 200);
});
