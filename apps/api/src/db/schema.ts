/**
 * The database, as Drizzle tables. See docs/architecture/backend-plan.md and
 * docs/architecture/data-model.md for why it is shaped this way.
 *
 * Three rules hold everywhere:
 * - Nothing is hard deleted. Things change state, so appeals, counts and
 *   history stay honest (decision A13).
 * - Every amount of money carries its currency (decision A14).
 * - Row level security is on for every table with no policies, so the
 *   public Supabase key reaches nothing. Only this API, signed in as the
 *   database owner, reads and writes.
 *
 * Enum values match the types in @snt/core, so rows map onto them directly.
 */

import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { ItemSpecs } from '@snt/core';

const id = () =>
  text()
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();
const money = () => numeric({ precision: 12, scale: 2, mode: 'number' });
const currency = () => text().notNull().default('USD');

/* ── People and roles ─────────────────────────────────────────────────── */

/**
 * What kind of account: an ordinary user, or the super admin (Hillary), who
 * sees and does everything. Our own staff are users placed in departments
 * (`staffDepartments`), never a role (decisions P39, P40;
 * docs/product/staff-console.md).
 */
export const role = pgEnum('role', ['user', 'super_admin']);

export const standing = pgEnum('standing', [
  'good',
  'warned',
  'limited',
  'suspended',
  'banned',
]);

/** Every account is a person. Stores hang off people through membership. */
export const people = pgTable(
  'people',
  {
    id: id(),
    /** The account (`authUsers.id`), linked at first sign in. */
    authUserId: uuid().unique(),
    /** The identity anchor, in international form: +263771234567. */
    phone: text().unique(),
    email: text(),
    /** First name and surname initial. Full names are never shown. */
    displayName: text().notNull(),
    role: role().notNull().default('user'),
    standing: standing().notNull().default('good'),
    suspendedUntil: timestamp({ withTimezone: true }),
    location: text(),
    /** Their profile photo's key on R2, if they chose one; their initials
        show without it (Hillary, 2026-12-22). */
    photo: text(),
    phoneVerifiedAt: timestamp({ withTimezone: true }),
    joinedAt: createdAt(),
    lastSeenAt: timestamp({ withTimezone: true }),
    /** The sealed super admin (docs/product/staff-console.md, section 9):
        a second super admin kept for emergencies, its password offline.
        Each time it opens the Staff console it is logged and every other
        super admin is told at once (routes/staffUnlock.ts). */
    sealed: boolean().notNull().default(false),
    /** Their account was deleted on a data request (routes/dataRequests.ts):
        the row stays, nameless, for the deal and report records on it. */
    deletedAt: timestamp({ withTimezone: true }),
    /** Where they came from when they joined (lib/firstSource.ts in the
        web app): the campaign's source tag, else the site that sent them,
        else "direct". Shown only as totals, on Growth. */
    signupSource: text(),
    /** The campaign tag they came in on, if any. */
    signupCampaign: text(),
  },
).enableRLS();

/* ── Stores ───────────────────────────────────────────────────────────── */

/** A gadget's kind: what a listing is, and what a store sells. */
export const category = pgEnum('category', [
  'phones',
  'laptops',
  'desktops',
  'consoles',
  'parts',
  'accessories',
  'other',
]);

export const stores = pgTable('stores', {
  id: id(),
  slug: text().notNull().unique(),
  name: text().notNull(),
  initials: text().notNull(),
  description: text().notNull().default(''),
  location: text().notNull(),
  openingHours: text().notNull().default(''),
  /** What it sells, chosen by its owner: the tabs its page shows (with any
      category it has listings in). None chosen: every tab. */
  categories: category().array().notNull().default([]),
  /** For calls and WhatsApp, in the +263 form. Empty: the owner's number. */
  phone: text(),
  /** The name before the last change, shown as "formerly …" for 30 days
      after `renamedAt`, so a record cannot be shed by renaming. */
  formerName: text(),
  renamedAt: timestamp({ withTimezone: true }),
  /** Set when staff have checked the business. Verified store badge. */
  verifiedAt: timestamp({ withTimezone: true }),
  /** Its logo's key on R2 (../r2.ts); none: its initials show instead. */
  logo: text(),
  createdAt: createdAt(),
  /** Closed by its owner. Its listings close with it. */
  closedAt: timestamp({ withTimezone: true }),
}).enableRLS();

/** What stands behind a store asking to be verified. */
export const verificationKind = pgEnum('verification_kind', ['registered', 'informal']);
export const verificationState = pgEnum('verification_state', ['pending', 'approved', 'declined']);

/**
 * A store owner's request for the Verified store badge, and what an admin
 * decided (docs/product/accounts-and-stores.md, "Verification"). Approving
 * sets the store's `verifiedAt`; a rename clears it, and the owner asks
 * again.
 */
export const verificationRequests = pgTable(
  'verification_requests',
  {
    id: id(),
    storeId: text()
      .notNull()
      .references(() => stores.id),
    requestedById: text()
      .notNull()
      .references(() => people.id),
    kind: verificationKind().notNull(),
    /** The registration number, or the council or market licence number. */
    reference: text().notNull(),
    state: verificationState().notNull().default('pending'),
    /** Why it was declined, for the owner. */
    note: text(),
    decidedById: text().references(() => people.id),
    decidedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.storeId, t.createdAt), index().on(t.state)],
).enableRLS();

/** The company's departments: each decides which Staff console sections
    its people see. */
export const staffDepartment = pgEnum('staff_department', [
  'trust_safety',
  'sales',
  'finance',
  'marketing',
  'devops',
  'executives',
  'board',
]);

/**
 * Our own team: one row for each department a person is in, as a member or
 * its lead. A person in two departments has two rows; a person with none is
 * an ordinary user. A lead also does the department's bigger actions and
 * adds or removes its members; only the super admin makes leads.
 */
export const staffDepartments = pgTable(
  'staff_departments',
  {
    personId: text()
      .notNull()
      .references(() => people.id),
    department: staffDepartment().notNull(),
    lead: boolean().notNull().default(false),
    addedById: text().references(() => people.id),
    addedAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.personId, t.department] })],
).enableRLS();

/**
 * Everything our team does in the Staff console, kept for checking (P43):
 * who did it, what, to whom, and when. The console never edits or deletes a
 * row. Team changes are the first kind; reports and other actions follow.
 */
export const staffLog = pgTable(
  'staff_log',
  {
    id: id(),
    actorId: text()
      .notNull()
      .references(() => people.id),
    /** What was done, e.g. "team.add", "team.remove", "team.lead". */
    action: text().notNull(),
    /** The person it was done to, where there is one. */
    targetPersonId: text().references(() => people.id),
    /** The particulars, e.g. { department: 'sales', lead: true }. */
    detail: jsonb().notNull().default({}),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.createdAt), index().on(t.targetPersonId, t.createdAt), index().on(t.actorId, t.createdAt)],
).enableRLS();

export const storeMemberRole = pgEnum('store_member_role', ['owner', 'staff']);

/** Who runs a store: one owner, any number of staff, each a person. */
export const storeMembers = pgTable(
  'store_members',
  {
    storeId: text()
      .notNull()
      .references(() => stores.id),
    personId: text()
      .notNull()
      .references(() => people.id),
    role: storeMemberRole().notNull(),
    addedAt: createdAt(),
    removedAt: timestamp({ withTimezone: true }),
  },
  (t) => [
    primaryKey({ columns: [t.storeId, t.personId] }),
    index().on(t.personId),
  ],
).enableRLS();

export const passKind = pgEnum('pass_kind', ['day', 'week', 'month']);

/**
 * A prepaid store pass. A store is paid exactly while a pass covers now;
 * there is no stored "paid" flag to go stale.
 */
export const storePasses = pgTable(
  'store_passes',
  {
    id: id(),
    storeId: text()
      .notNull()
      .references(() => stores.id),
    kind: passKind().notNull(),
    startsAt: timestamp({ withTimezone: true }).notNull(),
    endsAt: timestamp({ withTimezone: true }).notNull(),
    paymentId: text().references(() => payments.id),
    createdAt: createdAt(),
    /** When the owner was told it ends tomorrow, so they are told once. */
    reminderSentAt: timestamp({ withTimezone: true }),
    /** When its end was dealt with: the store's listings over the free
        limit paused, and the owner told. */
    lapseHandledAt: timestamp({ withTimezone: true }),
  },
  (t) => [index().on(t.storeId, t.endsAt)],
).enableRLS();

/* ── Items and listings ───────────────────────────────────────────────── */

export const condition = pgEnum('condition', [
  'boxed-new',
  'like-new',
  'good',
  'fair',
]);

/** A described device. A swap refers to two of them. */
export const items = pgTable('items', {
  id: id(),
  category: category().notNull(),
  name: text().notNull(),
  brand: text(),
  model: text(),
  condition: condition(),
  defects: text(),
  accessories: text(),
  specs: jsonb().$type<ItemSpecs>().notNull().default({}),
  /** Photo keys, in order. Something wanted has at most one: a swap's
      picture of what it is looking for, which is optional; a Wanted
      listing has none. */
  images: text().array().notNull().default(sql`'{}'`),
  wanted: boolean().notNull().default(false),
}).enableRLS();

export const listingType = pgEnum('listing_type', [
  'sale',
  'swap',
  'request',
  'auction',
]);

export const listingStatus = pgEnum('listing_status', [
  'draft',
  'live',
  'paused',
  'sold',
  'expired',
  'withdrawn',
  'removed',
]);

export const contactShownTo = pgEnum('contact_shown_to', ['everyone', 'offers']);

export const promotionSlot = pgEnum('promotion_slot', [
  'organic',
  'sponsored',
  'drop',
]);

/** What every listing carries, whatever its type. */
export const listings = pgTable(
  'listings',
  {
    id: id(),
    /** Readable, and never changed once published. */
    slug: text().notNull().unique(),
    type: listingType().notNull(),
    ownerId: text()
      .notNull()
      .references(() => people.id),
    /** Set when posted as a store. */
    storeId: text().references(() => stores.id),
    category: category().notNull(),
    title: text().notNull(),
    location: text().notNull(),
    status: listingStatus().notNull().default('draft'),
    createdAt: createdAt(),
    updatedAt: createdAt(),
    publishedAt: timestamp({ withTimezone: true }),
    expiresAt: timestamp({ withTimezone: true }),
    soldAt: timestamp({ withTimezone: true }),
    contactChannels: text().array().notNull().default(sql`'{}'`),
    contactSignedInOnly: boolean().notNull().default(false),
    contactShownTo: contactShownTo().notNull().default('everyone'),
    contactToStores: boolean().notNull().default(false),
    allowStoreOffers: boolean().notNull().default(true),
    viewCount: integer().notNull().default(0),
    tags: text().array().notNull().default(sql`'{}'`),
    /** Paused because its store's pass ended, not by its owner: live again
        with the next pass. */
    pausedByLapse: boolean().notNull().default(false),
  },
  (t) => [
    index().on(t.status, t.type, t.category),
    index().on(t.ownerId),
    index().on(t.storeId),
  ],
).enableRLS();

/** A sale: one item and its price. */
export const saleDetails = pgTable('sale_details', {
  listingId: text()
    .primaryKey()
    .references(() => listings.id),
  itemId: text()
    .notNull()
    .references(() => items.id),
  price: money().notNull(),
  previousPrice: money(),
  currency: currency(),
  negotiable: boolean().notNull().default(true),
  /** How many of this model a store holds. */
  stockCount: integer(),
  /** Whether buyers see "In stock" or "Only 2 left" on it; the store's
      choice, on by default (Hillary, 2026-12-22). */
  showStock: boolean().notNull().default(true),
  acceptsSwaps: boolean().notNull().default(false),
}).enableRLS();

export const cashDirection = pgEnum('cash_direction', [
  'i-add',
  'they-add',
  'straight',
]);

/** A swap: what the poster has, what they want, and the cash either way. */
export const swapDetails = pgTable('swap_details', {
  listingId: text()
    .primaryKey()
    .references(() => listings.id),
  hasItemId: text()
    .notNull()
    .references(() => items.id),
  wantsItemId: text()
    .notNull()
    .references(() => items.id),
  cashDirection: cashDirection().notNull(),
  cashAmount: money(),
  currency: currency(),
  /** "I add up to": the cash is a ceiling. */
  cashUpTo: boolean().notNull().default(false),
}).enableRLS();

/** A Wanted listing: what they want and what they will pay. */
export const requestDetails = pgTable('request_details', {
  listingId: text()
    .primaryKey()
    .references(() => listings.id),
  wantsItemId: text()
    .notNull()
    .references(() => items.id),
  budget: money().notNull(),
  currency: currency(),
}).enableRLS();

/** Defined so the shape can hold auctions later. Not built (decision A12). */
export const auctionDetails = pgTable('auction_details', {
  listingId: text()
    .primaryKey()
    .references(() => listings.id),
  itemId: text()
    .notNull()
    .references(() => items.id),
  startingPrice: money().notNull(),
  reservePrice: money(),
  currency: currency(),
  closesAt: timestamp({ withTimezone: true }).notNull(),
  extensionCount: integer().notNull().default(0),
}).enableRLS();

export const savedListings = pgTable(
  'saved_listings',
  {
    personId: text()
      .notNull()
      .references(() => people.id),
    listingId: text()
      .notNull()
      .references(() => listings.id),
    savedAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.personId, t.listingId] })],
).enableRLS();

/* ── Contact, offers and deals ────────────────────────────────────────── */

/** Someone tapped Show contact. A record, not a counter. */
export const reveals = pgTable(
  'reveals',
  {
    id: id(),
    listingId: text()
      .notNull()
      .references(() => listings.id),
    /** Only when signed in. */
    viewerId: text().references(() => people.id),
    /** For rate limits only. Never an identity. */
    deviceHash: text().notNull(),
    /** The network address, hashed: guests on one address share a daily
        cap, so clearing the browser does not reset the limit. */
    addressHash: text(),
    slot: promotionSlot().notNull().default('organic'),
    /** Which way was revealed: whatsapp, call, email or messenger. Each is
        recorded on its own, so a seller can be told how people reach them. */
    way: text(),
    createdAt: createdAt(),
  },
  (t) => [
    index().on(t.listingId),
    index().on(t.deviceHash, t.createdAt),
    index().on(t.addressHash, t.createdAt),
  ],
).enableRLS();

/**
 * Someone saw a store's own number from its page (Show contacts on
 * /store/<slug>), which is on no listing. Kept so it counts against the
 * same daily limit as reveals on listings.
 */
export const storeContacts = pgTable(
  'store_contacts',
  {
    id: id(),
    storeId: text()
      .notNull()
      .references(() => stores.id),
    viewerId: text().references(() => people.id),
    deviceHash: text().notNull(),
    addressHash: text(),
    createdAt: createdAt(),
  },
  (t) => [
    index().on(t.storeId),
    index().on(t.deviceHash, t.createdAt),
    index().on(t.addressHash, t.createdAt),
    index().on(t.viewerId, t.createdAt),
  ],
).enableRLS();

/**
 * Someone opened a listing's page: one row a device a listing every half
 * hour, never its owner. The time series behind Stats' views; each also adds
 * one to the listing's `viewCount`.
 */
export const listingViews = pgTable(
  'listing_views',
  {
    id: id(),
    listingId: text()
      .notNull()
      .references(() => listings.id),
    /** For counting once a half hour only. Never an identity. */
    deviceHash: text().notNull(),
    viewedAt: createdAt(),
  },
  (t) => [index().on(t.listingId, t.viewedAt), index().on(t.deviceHash, t.viewedAt)],
).enableRLS();

export const offerState = pgEnum('offer_state', [
  'pending',
  'accepted',
  'declined',
  'withdrawn',
]);

export const offerCashFrom = pgEnum('offer_cash_from', [
  'owner',
  'offerer',
  'none',
]);

export const offers = pgTable(
  'offers',
  {
    id: id(),
    listingId: text()
      .notNull()
      .references(() => listings.id),
    fromPersonId: text()
      .notNull()
      .references(() => people.id),
    /** Set when sent as a store. */
    fromStoreId: text().references(() => stores.id),
    /** What is put forward, when it is one of their own listings. */
    itemListingId: text().references(() => listings.id),
    itemName: text(),
    itemCondition: condition(),
    cashAmount: money().notNull().default(0),
    currency: currency(),
    cashFrom: offerCashFrom().notNull(),
    message: text(),
    /** The ways they can be reached, shown once accepted. */
    reachOn: text().array().notNull().default(sql`'{}'`),
    state: offerState().notNull().default('pending'),
    createdAt: createdAt(),
    answeredAt: timestamp({ withTimezone: true }),
  },
  (t) => [index().on(t.listingId), index().on(t.fromPersonId)],
).enableRLS();

export const dealSource = pgEnum('deal_source', ['offer', 'reveal']);
export const dealAnswer = pgEnum('deal_answer', ['yes', 'no', 'not-yet']);
export const dealState = pgEnum('deal_state', [
  'pending',
  'confirmed',
  'closed',
  'lapsed',
]);

/** "Did you make the deal?" Counted only when both say yes. */
export const dealChecks = pgTable(
  'deal_checks',
  {
    id: id(),
    source: dealSource().notNull(),
    offerId: text().references(() => offers.id),
    revealId: text().references(() => reveals.id),
    listingId: text()
      .notNull()
      .references(() => listings.id),
    askerId: text()
      .notNull()
      .references(() => people.id),
    ownerId: text()
      .notNull()
      .references(() => people.id),
    askerAnswer: dealAnswer(),
    askerAnsweredAt: timestamp({ withTimezone: true }),
    ownerAnswer: dealAnswer(),
    ownerAnsweredAt: timestamp({ withTimezone: true }),
    state: dealState().notNull().default('pending'),
    promptedAt: timestamp({ withTimezone: true }),
    deferredAt: timestamp({ withTimezone: true }),
    resolvedAt: timestamp({ withTimezone: true }),
    lapsesAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex().on(t.listingId, t.askerId, t.ownerId),
    index().on(t.askerId),
    index().on(t.ownerId),
  ],
).enableRLS();

/* ── Notifications ────────────────────────────────────────────────────── */

export const notificationKind = pgEnum('notification_kind', [
  'offer',
  'offer-reply',
  'deal',
  'lead',
  'reveal',
  'listing',
  'saved',
  'sponsor',
  'account',
  'report',
  'message',
]);

/** One line on a person's list, or on a store's list when storeId is set. */
export const notifications = pgTable(
  'notifications',
  {
    id: id(),
    personId: text().references(() => people.id),
    storeId: text().references(() => stores.id),
    kind: notificationKind().notNull(),
    text: text().notNull(),
    href: text().notNull(),
    readAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index().on(t.personId, t.createdAt),
    index().on(t.storeId, t.createdAt),
    check(
      'notification_has_audience',
      sql`${t.personId} is not null or ${t.storeId} is not null`,
    ),
  ],
).enableRLS();

/* ── Payments and boosts ──────────────────────────────────────────────── */

export const paymentPurpose = pgEnum('payment_purpose', ['store_pass', 'boost']);
export const paymentStatus = pgEnum('payment_status', [
  'pending',
  'paid',
  'failed',
  'cancelled',
]);

/** A payment through Paynow, for a store pass or a boost. */
export const payments = pgTable(
  'payments',
  {
    id: id(),
    personId: text()
      .notNull()
      .references(() => people.id),
    storeId: text().references(() => stores.id),
    purpose: paymentPurpose().notNull(),
    amount: money().notNull(),
    currency: currency(),
    provider: text().notNull().default('paynow'),
    /** Paynow's reference, so a repeated callback is recognised. */
    providerRef: text().unique(),
    status: paymentStatus().notNull().default('pending'),
    createdAt: createdAt(),
    paidAt: timestamp({ withTimezone: true }),
  },
  (t) => [index().on(t.personId)],
).enableRLS();

/** Every callback from Paynow, kept as it came. Append only (decision A15). */
export const paymentEvents = pgTable('payment_events', {
  id: id(),
  paymentId: text().references(() => payments.id),
  body: jsonb().notNull(),
  receivedAt: createdAt(),
}).enableRLS();

/** A boost on one listing: a daily budget for a set number of days. */
export const boosts = pgTable(
  'boosts',
  {
    id: id(),
    listingId: text()
      .notNull()
      .references(() => listings.id),
    boughtById: text()
      .notNull()
      .references(() => people.id),
    dailyBudget: money().notNull(),
    currency: currency(),
    startsAt: timestamp({ withTimezone: true }).notNull(),
    endsAt: timestamp({ withTimezone: true }).notNull(),
    stoppedAt: timestamp({ withTimezone: true }),
    paymentId: text().references(() => payments.id),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.listingId, t.endsAt)],
).enableRLS();

/* ── Reports, actions and appeals ─────────────────────────────────────── */

export const reportReason = pgEnum('report_reason', [
  'stolen',
  'not-as-described',
  'fake',
  'duplicate',
  'offensive',
  'wrong-category',
  'no-show',
  'asking-money-first',
  'abusive-messages',
  'other',
]);

/** Open, then claimed by one moderator, then approved or cleared. */
export const reportState = pgEnum('report_state', [
  'open',
  'claimed',
  'approved',
  'cleared',
]);

/** A report on a listing or on a person. Never deleted, even when cleared. */
export const reports = pgTable(
  'reports',
  {
    id: id(),
    /** Shown to staff as REP 2026 0001. */
    number: integer().generatedAlwaysAsIdentity(),
    reporterId: text()
      .notNull()
      .references(() => people.id),
    listingId: text().references(() => listings.id),
    /** A chat reported from its menu: staff may then read that chat. */
    chatId: text().references((): AnyPgColumn => chats.id),
    /** The person reported, or the listing's owner when it is a listing. */
    personId: text()
      .notNull()
      .references(() => people.id),
    reason: reportReason().notNull(),
    details: text(),
    state: reportState().notNull().default('open'),
    claimedById: text().references(() => people.id),
    claimedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    closedAt: timestamp({ withTimezone: true }),
  },
  (t) => [
    index().on(t.state, t.createdAt),
    index().on(t.personId),
    index().on(t.listingId),
  ],
).enableRLS();

export const actionKind = pgEnum('action_kind', [
  'none',
  'warning',
  'removal',
  'suspension',
  'ban',
]);

/** What staff decided, by whom and why. Reversed, never deleted. */
export const moderationActions = pgTable(
  'moderation_actions',
  {
    id: id(),
    reportId: text().references(() => reports.id),
    personId: text()
      .notNull()
      .references(() => people.id),
    listingId: text().references(() => listings.id),
    decidedById: text()
      .notNull()
      .references(() => people.id),
    kind: actionKind().notNull(),
    /** The reason it was decided under, changed from the report's if wrong. */
    reason: reportReason().notNull(),
    note: text(),
    /** For a suspension. */
    until: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    reversedAt: timestamp({ withTimezone: true }),
    reversedById: text().references(() => people.id),
  },
  (t) => [index().on(t.personId), index().on(t.reportId)],
).enableRLS();

export const appealOutcome = pgEnum('appeal_outcome', ['upheld', 'overturned']);

/** One appeal per action, reviewed by an admin other than the one who decided. */
export const appeals = pgTable('appeals', {
  id: id(),
  actionId: text()
    .notNull()
    .unique()
    .references(() => moderationActions.id),
  personId: text()
    .notNull()
    .references(() => people.id),
  statement: text().notNull(),
  reviewedById: text().references(() => people.id),
  outcome: appealOutcome(),
  reason: text(),
  createdAt: createdAt(),
  reviewedAt: timestamp({ withTimezone: true }),
}).enableRLS();

/** What a store's leads are: requests for items like its live stock, or
    any request in the categories it chooses (to source to order). */
export const leadMatch = pgEnum('lead_match', ['stock', 'categories']);

/**
 * A store's lead settings (docs/features/wanted-and-leads.md): `match` and
 * `categories` decide both what its Leads list shows and what it is alerted
 * about; `alerts` holds the rest of the alert settings (whether on, the
 * WhatsApp number, quiet hours, swaps, a least budget), as the app's
 * LeadAlertSettings has them. No row: the defaults, Items in my stock.
 */
export const storeLeadSettings = pgTable('store_lead_settings', {
  storeId: text()
    .primaryKey()
    .references(() => stores.id),
  match: leadMatch().notNull().default('stock'),
  categories: category().array().notNull().default([]),
  alerts: jsonb().$type<StoreLeadAlerts>().notNull(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

/** The alert part of a store's lead settings. */
export interface StoreLeadAlerts {
  enabled: boolean;
  whatsapp: { on: boolean; number: string; confirmed: boolean };
  includeSwaps: boolean;
  minBudget: number | null;
  quietHours: { on: boolean; from: string; to: string };
}

/**
 * The cards a team member chose for My overview, the first tab of their
 * Overview, in their order (tile keys from routes/overview.ts). Only cards
 * of their own departments are kept; one they can no longer see is left
 * out when the Overview is read.
 */
export const staffOverviewCards = pgTable('staff_overview_cards', {
  personId: text()
    .primaryKey()
    .references(() => people.id),
  cards: text().array().notNull().default([]),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

/* ── Growth and health (Phase 7) ──────────────────────────────────────── */

/**
 * What people search for (routes/growth.ts), with no one's name on it:
 * one row a term a day ("2026-11-03") and one a term a month ("2026-11"),
 * counted up as searches come. Day rows are cleared after two months; month
 * rows stay, so a year can be put beside the next. Anything that looks like
 * a phone number or an email is taken out before a term is kept.
 */
export const searchCounts = pgTable(
  'search_counts',
  {
    period: text().notNull(),
    term: text().notNull(),
    count: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.period, t.term] })],
).enableRLS();

/**
 * A request the API answered with an error, or slowly (over 2 seconds),
 * for DevOps (recordRequests.ts). Only the route's pattern, never its
 * address, so no one's id or details are kept. Each is kept two months;
 * `requestIssueMonths` keeps the totals for good.
 */
export const requestIssues = pgTable(
  'request_issues',
  {
    id: id(),
    kind: text().$type<'error' | 'slow'>().notNull(),
    method: text().notNull(),
    route: text().notNull(),
    status: integer().notNull(),
    ms: integer().notNull(),
    at: createdAt(),
  },
  (t) => [index().on(t.at)],
).enableRLS();

/** Errors and slow requests a month a route, for comparing year on year. */
export const requestIssueMonths = pgTable(
  'request_issue_months',
  {
    month: text().notNull(),
    route: text().notNull(),
    kind: text().$type<'error' | 'slow'>().notNull(),
    count: integer().notNull().default(0),
    totalMs: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.month, t.route, t.kind] })],
).enableRLS();

/* ── Sign in ──────────────────────────────────────────────────────────── */

/**
 * Accounts and sign in, kept by Better Auth (../accounts.ts): our own, in
 * our own database. These four tables are its, in the shape it asks for;
 * everything about a user as the platform knows them is in `people`, tied
 * to the account by `people.authUserId`.
 *
 * An account that signed up by phone has a stand in email (Better Auth
 * needs one), never shown and never written to.
 */
export const authUsers = pgTable('auth_users', {
  id: uuid().primaryKey(),
  /** The full name given at sign up; `people.displayName` is what is shown. */
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  /** In international form: +263771234567. */
  phoneNumber: text().unique(),
  phoneNumberVerified: boolean(),
  /** Their neighbourhood and town from sign up: "Mbare, Harare". */
  location: text(),
  createdAt: createdAt(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

/** One sign in on one device, ended by signing out or by its date. */
export const authSessions = pgTable(
  'auth_sessions',
  {
    id: text().primaryKey(),
    userId: uuid()
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    token: text().notNull().unique(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    ipAddress: text(),
    userAgent: text(),
    createdAt: createdAt(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.userId)],
).enableRLS();

/** How an account signs in: its password, hashed. */
export const authAccounts = pgTable(
  'auth_accounts',
  {
    id: text().primaryKey(),
    userId: uuid()
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    accountId: text().notNull(),
    providerId: text().notNull(),
    password: text(),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: timestamp({ withTimezone: true }),
    refreshTokenExpiresAt: timestamp({ withTimezone: true }),
    scope: text(),
    createdAt: createdAt(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.userId)],
).enableRLS();

/** Codes and links waiting to be used: an email code, a password reset. */
export const authVerifications = pgTable(
  'auth_verifications',
  {
    id: text().primaryKey(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.identifier)],
).enableRLS();

/**
 * What users tell us from Send feedback (routes/feedback.ts), signed in or
 * not, read in the Staff console's Feedback section. `page` is where they
 * were when they opened it, so a recording in Clarity can be found.
 */
export const feedback = pgTable(
  'feedback',
  {
    id: id(),
    /** Who sent it, if they were signed in. */
    personId: text().references(() => people.id, { onDelete: 'set null' }),
    message: text().notNull(),
    /** The page they came from, e.g. "/listing/iphone-12-pro". */
    page: text(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.createdAt)],
).enableRLS();

/* ── Chat (docs/features/chat.md) ─────────────────────────────────────── */

/**
 * A chat between two sides about one listing: whoever started it (from the
 * listing's Message contact way, or by an offer the owner accepted), and
 * the listing's owner. A side is a store when `fromStoreId` or
 * `ownerStoreId` is set, and then any of its members writes as the store.
 * One chat per listing and person who started it. It is closed, for both
 * sides, while either user is banned or one has blocked the other: worked
 * out each time (apps/api/src/chat.ts), never stored, so it reopens by
 * itself when that ends.
 */
export const chats = pgTable(
  'chats',
  {
    id: id(),
    listingId: text()
      .notNull()
      .references(() => listings.id),
    /** The accepted offer it came from; none when started by Message. */
    offerId: text().references(() => offers.id),
    /** Who started it, and the store they wrote as, if any. */
    fromPersonId: text()
      .notNull()
      .references(() => people.id),
    fromStoreId: text().references(() => stores.id),
    /** The listing's owner, and its store when it is a store's listing. */
    ownerPersonId: text()
      .notNull()
      .references(() => people.id),
    ownerStoreId: text().references(() => stores.id),
    createdAt: createdAt(),
    lastMessageAt: timestamp({ withTimezone: true }),
  },
  (t) => [
    uniqueIndex().on(t.listingId, t.fromPersonId),
    index().on(t.fromPersonId, t.lastMessageAt),
    index().on(t.ownerPersonId, t.lastMessageAt),
    index().on(t.fromStoreId),
    index().on(t.ownerStoreId),
  ],
).enableRLS();

/** One message in a chat. Text only; at most 2,000 characters. */
export const chatMessages = pgTable(
  'chat_messages',
  {
    id: id(),
    chatId: text()
      .notNull()
      .references(() => chats.id, { onDelete: 'cascade' }),
    senderPersonId: text().references(() => people.id, { onDelete: 'set null' }),
    /** Sent as this store, by one of its members. */
    senderStoreId: text().references(() => stores.id),
    body: text().notNull(),
    createdAt: createdAt(),
    /** When the other side read it. */
    readAt: timestamp({ withTimezone: true }),
    /** The message this one answers, shown quoted above it. */
    replyToId: text().references((): AnyPgColumn => chatMessages.id, { onDelete: 'set null' }),
    /** When its sender last changed it (within 15 minutes of sending). */
    editedAt: timestamp({ withTimezone: true }),
    /** What it first said, before any change: for our team only, when the
        chat is reported, so a change can never hide what was said. */
    originalBody: text(),
  },
  (t) => [index().on(t.chatId, t.createdAt)],
).enableRLS();

/** A user who blocked another: their chats close until it is undone. */
export const chatBlocks = pgTable(
  'chat_blocks',
  {
    blockerId: text()
      .notNull()
      .references(() => people.id, { onDelete: 'cascade' }),
    blockedId: text()
      .notNull()
      .references(() => people.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.blockerId, t.blockedId] })],
).enableRLS();
