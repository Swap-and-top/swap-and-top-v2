/**
 * Reading listings from the database into the shapes in schemas.ts: the
 * shared row, its sale, swap or Wanted detail, its items, and the counts that
 * come from other records (reveals, offers, boosts).
 */

import { and, count, desc, eq, gt, ilike, inArray, isNull, lt, lte, ne, notInArray, or, type SQL } from 'drizzle-orm';
import type { z } from '@hono/zod-openapi';
import { db } from './db/client';
import * as t from './db/schema';
import { dayMonth, settlePasses } from './passes';
import type { ItemSchema, ListingSchema } from './schemas';
import { photoUrl } from './r2';
import { NO_SPEC_FILTERS, searchListings, suggestSearchTerms, type Category, type Listing } from '@snt/core';

type ListingOut = z.infer<typeof ListingSchema>;
type ItemOut = z.infer<typeof ItemSchema>;

/** Nulls from the database become missing fields, as in @snt/core. */
const opt = <T>(value: T | null): T | undefined => value ?? undefined;
const dateOnly = (value: Date | null) => (value ? value.toISOString().slice(0, 10) : '');

/** "Just now", "12 minutes ago", "2h ago", "Yesterday", "4 days ago",
    "3 weeks ago": when it went up. Worked out here, as it is loaded, so the
    page and the browser show the same words. */
function postedLabel(at: Date): string {
  const minutes = Math.floor((Date.now() - at.getTime()) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return minutes === 1 ? '1 minute ago' : `${minutes} minutes ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  if (hours < 48) return 'Yesterday';
  const days = Math.floor(hours / 24);
  if (days < 14) return `${days} days ago`;
  return `${Math.floor(days / 7)} weeks ago`;
}

/**
 * Listings anyone may see: the owner is not suspended or banned, and the
 * store it was posted as is not closed. Applied in the query, so such
 * listings can never reach the feed (docs/features/moderation.md).
 */
export const visibleOwner = and(
  notInArray(t.people.standing, ['suspended', 'banned']),
  isNull(t.stores.closedAt),
);

/** Listings matching `where`, newest first, in the API's shape. */
export async function loadListings(where: SQL | undefined, limit = 100): Promise<ListingOut[]> {
  const rows = await db
    .select({
      listing: t.listings,
      poster: { displayName: t.people.displayName, joinedAt: t.people.joinedAt, photo: t.people.photo },
      store: {
        slug: t.stores.slug,
        name: t.stores.name,
        initials: t.stores.initials,
        logo: t.stores.logo,
        verifiedAt: t.stores.verifiedAt,
      },
    })
    .from(t.listings)
    .innerJoin(t.people, eq(t.people.id, t.listings.ownerId))
    .leftJoin(t.stores, eq(t.stores.id, t.listings.storeId))
    .where(and(visibleOwner, where))
    .orderBy(desc(t.listings.publishedAt), desc(t.listings.id))
    .limit(limit);
  if (rows.length === 0) return [];

  const ids = rows.map((row) => row.listing.id);
  const owners = [...new Set(rows.map((row) => row.listing.ownerId))];
  const storeIds = [...new Set(rows.flatMap((row) => (row.listing.storeId ? [row.listing.storeId] : [])))];
  const now = new Date();

  // Everything else in one batch, the items too, found through the details
  // rather than after them: each trip to the database is slow from afar.
  const [sales, swaps, requests, reveals, offers, boosts, itemRows, asked, owned, upheld, stock] = await Promise.all([
    db.select().from(t.saleDetails).where(inArray(t.saleDetails.listingId, ids)),
    db.select().from(t.swapDetails).where(inArray(t.swapDetails.listingId, ids)),
    db.select().from(t.requestDetails).where(inArray(t.requestDetails.listingId, ids)),
    db
      .select({ listingId: t.reveals.listingId, n: count() })
      .from(t.reveals)
      .where(inArray(t.reveals.listingId, ids))
      .groupBy(t.reveals.listingId),
    db
      .select({ listingId: t.offers.listingId, n: count() })
      .from(t.offers)
      // Withdrawn offers are as if never made.
      .where(and(inArray(t.offers.listingId, ids), ne(t.offers.state, 'withdrawn')))
      .groupBy(t.offers.listingId),
    db
      .select({ listingId: t.boosts.listingId })
      .from(t.boosts)
      .where(
        and(
          inArray(t.boosts.listingId, ids),
          lte(t.boosts.startsAt, now),
          gt(t.boosts.endsAt, now),
          isNull(t.boosts.stoppedAt),
        ),
      ),
    db
      .select()
      .from(t.items)
      .where(
        or(
          inArray(
            t.items.id,
            db.select({ id: t.saleDetails.itemId }).from(t.saleDetails).where(inArray(t.saleDetails.listingId, ids)),
          ),
          inArray(
            t.items.id,
            db.select({ id: t.swapDetails.hasItemId }).from(t.swapDetails).where(inArray(t.swapDetails.listingId, ids)),
          ),
          inArray(
            t.items.id,
            db.select({ id: t.swapDetails.wantsItemId }).from(t.swapDetails).where(inArray(t.swapDetails.listingId, ids)),
          ),
          inArray(
            t.items.id,
            db
              .select({ id: t.requestDetails.wantsItemId })
              .from(t.requestDetails)
              .where(inArray(t.requestDetails.listingId, ids)),
          ),
        ),
      ),
    // Who posted them: deals both sides confirmed, as asker or as owner.
    db
      .select({ personId: t.dealChecks.askerId, n: count() })
      .from(t.dealChecks)
      .where(and(eq(t.dealChecks.state, 'confirmed'), inArray(t.dealChecks.askerId, owners)))
      .groupBy(t.dealChecks.askerId),
    db
      .select({ personId: t.dealChecks.ownerId, n: count() })
      .from(t.dealChecks)
      .where(and(eq(t.dealChecks.state, 'confirmed'), inArray(t.dealChecks.ownerId, owners)))
      .groupBy(t.dealChecks.ownerId),
    // And whether any report against them was upheld.
    db
      .selectDistinct({ personId: t.reports.personId })
      .from(t.reports)
      .where(and(eq(t.reports.state, 'approved'), inArray(t.reports.personId, owners))),
    // The stores they were posted as: how many live listings each has.
    storeIds.length
      ? db
          .select({ storeId: t.listings.storeId, n: count() })
          .from(t.listings)
          .where(
            and(
              inArray(t.listings.storeId, storeIds),
              eq(t.listings.status, 'live'),
              inArray(t.listings.type, ['sale', 'swap']),
            ),
          )
          .groupBy(t.listings.storeId)
      : Promise.resolve([]),
  ]);

  const items = new Map(itemRows.map((item) => [item.id, item]));

  const itemOut = (id: string): ItemOut => {
    const item = items.get(id)!;
    return {
      id: item.id,
      category: item.category,
      name: item.name,
      brand: opt(item.brand),
      model: opt(item.model),
      condition: opt(item.condition),
      defects: opt(item.defects),
      accessories: opt(item.accessories),
      specs: item.specs as Record<string, string>,
      images: item.images.map(photoUrl),
      wanted: item.wanted,
    };
  };
  const deals = new Map<string, number>();
  for (const row of [...asked, ...owned]) {
    if (row.personId) deals.set(row.personId, (deals.get(row.personId) ?? 0) + row.n);
  }
  const reported = new Set(upheld.map((row) => row.personId));
  const stockOf = new Map(stock.map((row) => [row.storeId, row.n]));
  const revealCount = new Map(reveals.map((r) => [r.listingId, r.n]));
  const offerCount = new Map(offers.map((o) => [o.listingId, o.n]));
  const boosted = new Set(boosts.map((b) => b.listingId));

  return rows.flatMap(({ listing, poster, store }): ListingOut[] => {
    const shared = {
      id: listing.id,
      slug: listing.slug,
      ownerId: listing.ownerId,
      storeId: opt(listing.storeId),
      poster: {
        id: listing.ownerId,
        displayName: poster.displayName || 'Someone',
        ...(poster.photo ? { photo: photoUrl(poster.photo) } : {}),
        joinedAt: dateOnly(poster.joinedAt),
        confirmedDeals: deals.get(listing.ownerId) ?? 0,
        hasUpheldReports: reported.has(listing.ownerId),
      },
      ...(listing.storeId && store
        ? {
            store: {
              id: listing.storeId,
              slug: store.slug,
              name: store.name,
              initials: store.initials,
              ...(store.logo ? { logo: photoUrl(store.logo) } : {}),
              verified: store.verifiedAt !== null,
              stockCount: stockOf.get(listing.storeId) ?? 0,
            },
          }
        : {}),
      category: listing.category,
      title: listing.title,
      location: listing.location,
      status: listing.status,
      createdAt: dateOnly(listing.createdAt),
      expiresAt: dateOnly(listing.expiresAt),
      postedLabel: postedLabel(listing.publishedAt ?? listing.createdAt),
      ...(listing.status === 'sold' && listing.soldAt ? { soldLabel: dayMonth(listing.soldAt) } : {}),
      contactChannels: listing.contactChannels,
      contactSignedInOnly: listing.contactSignedInOnly,
      contactShownTo: listing.contactShownTo,
      contactToStores: listing.contactToStores,
      allowStoreOffers: listing.allowStoreOffers,
      viewCount: listing.viewCount,
      revealCount: revealCount.get(listing.id) ?? 0,
      promotion: boosted.has(listing.id) ? ('sponsored' as const) : ('organic' as const),
      tags: listing.tags,
    };

    if (listing.type === 'sale') {
      const sale = sales.find((s) => s.listingId === listing.id);
      if (!sale) return [];
      return [
        {
          ...shared,
          type: 'sale',
          item: itemOut(sale.itemId),
          price: sale.price,
          negotiable: sale.negotiable,
          stockCount: opt(sale.stockCount),
          showStock: sale.showStock,
          previousPrice: opt(sale.previousPrice),
          acceptsSwaps: sale.acceptsSwaps,
          offerCount: offerCount.get(listing.id) ?? 0,
        },
      ];
    }
    if (listing.type === 'swap') {
      const swap = swaps.find((s) => s.listingId === listing.id);
      if (!swap) return [];
      return [
        {
          ...shared,
          type: 'swap',
          has: itemOut(swap.hasItemId),
          wants: itemOut(swap.wantsItemId),
          cashDirection: swap.cashDirection,
          cashAmount: opt(swap.cashAmount),
          cashUpTo: swap.cashUpTo,
          offerCount: offerCount.get(listing.id) ?? 0,
        },
      ];
    }
    if (listing.type === 'request') {
      const request = requests.find((r) => r.listingId === listing.id);
      if (!request) return [];
      return [
        {
          ...shared,
          type: 'request',
          wants: itemOut(request.wantsItemId),
          budget: request.budget,
          responseCount: offerCount.get(listing.id) ?? 0,
        },
      ];
    }
    // Auctions are defined but not built.
    return [];
  });
}

/** The cursor is the last listing's published time and id, opaque to clients. */
const encodeCursor = (publishedAt: string, id: string) =>
  Buffer.from(`${publishedAt}|${id}`).toString('base64url');
const decodeCursor = (cursor: string) => {
  const [time, id] = Buffer.from(cursor, 'base64url').toString().split('|');
  return time && id ? { time: new Date(time), id } : null;
};

/**
 * One page of the feed, newest first: live listings, narrowed by type,
 * category and area, `limit` at a time, after `cursor` (the page before's
 * nextCursor). The home page builds its first page with it; the browser
 * asks GET /api/listings for the rest.
 */
export async function feedPage({
  type,
  category,
  location,
  limit,
  cursor,
}: {
  type?: 'sale' | 'swap' | 'request';
  category?: 'phones' | 'laptops' | 'desktops' | 'consoles' | 'parts' | 'accessories' | 'other';
  location?: string;
  limit: number;
  cursor?: string;
}): Promise<{ listings: ListingOut[]; nextCursor?: string }> {
  const after = cursor ? decodeCursor(cursor) : null;
  const where: (SQL | undefined)[] = [
    eq(t.listings.status, 'live'),
    type ? eq(t.listings.type, type) : notInArray(t.listings.type, ['auction']),
    category ? eq(t.listings.category, category) : undefined,
    location ? ilike(t.listings.location, `%${location}%`) : undefined,
    after
      ? or(
          lt(t.listings.publishedAt, after.time),
          and(eq(t.listings.publishedAt, after.time), lt(t.listings.id, after.id)),
        )
      : undefined,
  ];

  // One more than asked, to know whether there is a next page.
  const found = await loadListings(and(...where), limit + 1);
  const listings = found.slice(0, limit);
  const last = listings.at(-1);
  if (found.length <= limit || !last) return { listings };
  const [row] = await db
    .select({ at: t.listings.publishedAt })
    .from(t.listings)
    .where(eq(t.listings.id, last.id));
  const at = row?.at?.toISOString();
  return { listings, nextCursor: at ? encodeCursor(at, last.id) : undefined };
}

/** The feed's first page, built on the server for the type and category
    the address names: passes settled first. */
export async function feedFirstPage(
  limit: number,
  filters: { type?: 'sale' | 'swap' | 'request'; category?: Category } = {},
) {
  // Ended store passes pause what a free store may not keep live first.
  await settlePasses();
  return feedPage({ limit, ...filters });
}

/**
 * The live listings search reads, kept for 30 seconds in this server, so a
 * person typing does not read the database at each letter.
 */
let searchable: { at: number; listings: ListingOut[] } | null = null;
async function searchableListings(): Promise<ListingOut[]> {
  if (searchable && Date.now() - searchable.at < 30_000) return searchable.listings;
  const listings = await loadListings(eq(t.listings.status, 'live'), 2000);
  searchable = { at: Date.now(), listings };
  return listings;
}

/**
 * One page of search results, matched as the app always has (searchListings
 * and suggestSearchTerms in @snt/core), here on the server so the browser
 * only gets the page it shows, and the item names to suggest.
 */
export async function searchPage({
  q = '',
  type,
  category,
  min = '',
  max = '',
  limit,
  offset = 0,
}: {
  q?: string;
  type?: 'sale' | 'swap' | 'request';
  category?: Category;
  min?: string;
  max?: string;
  limit: number;
  offset?: number;
}) {
  const live = (await searchableListings()) as unknown as Listing[];
  const ofType = live.filter((listing) => !type || listing.type === type);
  const results = searchListings(ofType, {
    ...NO_SPEC_FILTERS,
    query: q,
    category: category ?? 'all',
    minPrice: min,
    maxPrice: max,
  });
  const next = offset + limit;
  return {
    listings: results.slice(offset, next) as unknown as ListingOut[],
    total: results.length,
    nextOffset: next < results.length ? next : undefined,
    terms: suggestSearchTerms(ofType, q, category ?? 'all'),
  };
}

/** Every live listing, newest first: the feed, built on the server. */
export async function liveListings(): Promise<ListingOut[]> {
  // Ended store passes pause what a free store may not keep live first.
  await settlePasses();
  return loadListings(eq(t.listings.status, 'live'), 500);
}

/** One listing by its slug, unless it is a draft or was removed. */
export async function listingBySlug(slug: string): Promise<ListingOut | undefined> {
  const [listing] = await loadListings(
    and(eq(t.listings.slug, slug), notInArray(t.listings.status, ['draft', 'removed'])),
    1,
  );
  return listing;
}
