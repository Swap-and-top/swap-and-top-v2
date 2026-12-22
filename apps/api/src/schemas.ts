/**
 * What the API sends back, as Zod schemas. The same schemas check the
 * responses and write the OpenAPI contract that the Swagger page at /docs
 * shows. Shapes follow the types in @snt/core, so the web app can move from
 * mock data to the API without changing its components.
 */

import { z } from '@hono/zod-openapi';

const category = z
  .enum(['phones', 'laptops', 'desktops', 'consoles', 'parts', 'accessories', 'other'])
  .openapi({ example: 'laptops' });

const condition = z.enum(['boxed-new', 'like-new', 'good', 'fair']);

export const ItemSchema = z
  .object({
    id: z.string(),
    category,
    name: z.string().openapi({ example: 'ThinkPad T480' }),
    brand: z.string().optional(),
    model: z.string().optional(),
    condition: condition.optional(),
    defects: z.string().optional(),
    accessories: z.string().optional(),
    specs: z.record(z.string(), z.string()),
    images: z.array(z.string()),
    wanted: z.boolean(),
  })
  .openapi('Item');

/** Who posted it, as cards and listing pages show them. */
const PosterSchema = z.object({
  id: z.string(),
  /** "Hillary M.": first name and the surname's initial. */
  displayName: z.string(),
  /** Their profile photo's address, if they chose one. */
  photo: z.string().optional(),
  joinedAt: z.string().openapi({ example: '2026-09-24' }),
  /** Deals both sides confirmed. */
  confirmedDeals: z.number().int(),
  /** Any report against them upheld by our team. */
  hasUpheldReports: z.boolean(),
});

/** The store it was posted as, as cards and listing pages show it. */
const ListingStoreSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  initials: z.string(),
  logo: z.string().optional(),
  verified: z.boolean(),
  /** Its live listings for sale or swap. */
  stockCount: z.number().int(),
});

const base = {
  id: z.string(),
  slug: z.string().openapi({ example: 'thinkpad-t480-i5-8gb-256gb' }),
  ownerId: z.string(),
  storeId: z.string().optional(),
  poster: PosterSchema,
  /** Present when posted as a store. */
  store: ListingStoreSchema.optional(),
  category,
  title: z.string(),
  location: z.string(),
  status: z.enum(['draft', 'live', 'paused', 'sold', 'expired', 'withdrawn', 'removed']),
  createdAt: z.string().openapi({ example: '2026-09-24' }),
  expiresAt: z.string(),
  /** How long ago it went up, worked out as it is loaded: "2h ago",
      "Yesterday", "4 days ago". Shown on cards and listing pages. */
  postedLabel: z.string().openapi({ example: '2h ago' }),
  /** While sold (or swapped, or found): the day it was, "3 Dec". */
  soldLabel: z.string().optional().openapi({ example: '3 Dec' }),
  contactChannels: z.array(z.string()),
  contactSignedInOnly: z.boolean(),
  contactShownTo: z.enum(['everyone', 'offers']),
  contactToStores: z.boolean(),
  allowStoreOffers: z.boolean(),
  viewCount: z.number().int(),
  /** Counted from the reveal records. */
  revealCount: z.number().int(),
  /** Sponsored while a boost runs. */
  promotion: z.enum(['organic', 'sponsored', 'drop']),
  tags: z.array(z.string()),
};

export const SaleListingSchema = z
  .object({
    ...base,
    type: z.literal('sale'),
    item: ItemSchema,
    price: z.number(),
    negotiable: z.boolean(),
    stockCount: z.number().int().optional(),
    /** Whether buyers see its stock, in words. */
    showStock: z.boolean(),
    previousPrice: z.number().optional(),
    acceptsSwaps: z.boolean(),
    /** Offers on it, withdrawn ones aside. */
    offerCount: z.number().int().optional(),
  })
  .openapi('SaleListing');

export const SwapListingSchema = z
  .object({
    ...base,
    type: z.literal('swap'),
    has: ItemSchema,
    wants: ItemSchema,
    cashDirection: z.enum(['i-add', 'they-add', 'straight']),
    cashAmount: z.number().optional(),
    cashUpTo: z.boolean(),
    offerCount: z.number().int(),
  })
  .openapi('SwapListing');

export const RequestListingSchema = z
  .object({
    ...base,
    type: z.literal('request'),
    wants: ItemSchema,
    budget: z.number(),
    responseCount: z.number().int(),
  })
  .openapi('WantedListing');

export const ListingSchema = z
  .discriminatedUnion('type', [SaleListingSchema, SwapListingSchema, RequestListingSchema])
  .openapi('Listing');

export const ListingPageSchema = z
  .object({
    listings: z.array(ListingSchema),
    /** Pass back as `cursor` for the next page. Missing on the last page. */
    nextCursor: z.string().optional(),
  })
  .openapi('ListingPage');

export const SearchPageSchema = z
  .object({
    listings: z.array(ListingSchema),
    /** How many match in all. */
    total: z.number().int(),
    /** Pass back as `offset` for the next page. Missing on the last page. */
    nextOffset: z.number().int().optional(),
    /** Item names to suggest for what was typed, e.g. "Lenovo ThinkPad T480". */
    terms: z.array(z.string()),
  })
  .openapi('SearchPage');

export const StoreSchema = z
  .object({
    id: z.string(),
    slug: z.string().openapi({ example: 'kopje-computers' }),
    name: z.string(),
    initials: z.string(),
    /** Its logo's address; missing: show its initials. */
    logo: z.string().optional(),
    description: z.string(),
    location: z.string(),
    openingHours: z.string(),
    /** What it sells, as its owner chose: its page's tabs. */
    categories: z.array(category),
    /** Its name before a rename, for 30 days after. */
    formerName: z.string().optional(),
    verified: z.boolean(),
    /** Live listings for sale or swap. */
    stockCount: z.number().int(),
    confirmedDeals: z.number().int(),
    replyHours: z.number(),
    joinedAt: z.string(),
    listings: z.array(ListingSchema),
  })
  .openapi('Store');

export const ErrorSchema = z
  .object({
    error: z.string().openapi({ example: 'Listing not found' }),
    /** Set where the app acts on it: `limit` when a listing limit is reached. */
    code: z.string().optional(),
  })
  .openapi('Error');

export const MeSchema = z
  .object({
    id: z.string().openapi({ example: 'u-tarisai' }),
    /** Empty for a new person until they give their name. */
    displayName: z.string().openapi({ example: 'Tarisai M.' }),
    /** Their full name as they gave it, for them alone to change. */
    firstName: z.string().openapi({ example: 'Tarisai' }),
    surname: z.string().openapi({ example: 'Moyo' }),
    /** "Avondale, Harare", once they have said where they are. */
    location: z.string().optional(),
    /** Their profile photo's address; missing: their initials show. */
    photo: z.string().optional(),
    phone: z.string().optional().openapi({ example: '+263770000001' }),
    phoneVerified: z.boolean(),
    /** May post, make offers and add photos: a verified phone, or a
        verified email until SMS is set up. */
    mayAct: z.boolean(),
    role: z.enum(['user', 'super_admin']),
    /** The departments of our own team they are in, as member or lead. */
    staff: z.array(
      z.object({
        department: z.enum(['trust_safety', 'sales', 'finance', 'marketing', 'devops', 'executives', 'board']),
        lead: z.boolean(),
      }),
    ),
    standing: z.enum(['good', 'warned', 'limited', 'suspended', 'banned']),
    /** While banned: the ban, to see it and appeal (/appeal/{id}). */
    banActionId: z.string().optional(),
    /** The stores they own or work for. */
    stores: z.array(
      z.object({
        id: z.string(),
        slug: z.string(),
        name: z.string(),
        role: z.enum(['owner', 'staff']),
        /** When its paid time ends ("10 Nov"), counting passes bought
            ahead; missing while it is a free store. */
        paidUntil: z.string().optional().openapi({ example: '10 Nov' }),
        /** The store's own number ("077 123 4567"), for its owner only;
            missing when it uses the owner's. */
        phone: z.string().optional(),
        /** Verified store, and whether a request for it is waiting. */
        verified: z.boolean(),
        verifyPending: z.boolean(),
        /** Its logo's address; missing: its initials show instead. */
        logo: z.string().optional(),
        /** "Avondale, Harare": where it is. */
        location: z.string(),
      }),
    ),
  })
  .openapi('Me');
