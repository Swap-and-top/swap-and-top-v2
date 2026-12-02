/**
 * Listings from the database, for the pages built on the server (the feed,
 * a listing page). Read straight from the API's own code, not over HTTP, so
 * a page can be built ahead of time. The shapes are @snt/core's, as the API
 * promises (apps/api/src/schemas.ts).
 *
 * If the database cannot be reached (a build with no DATABASE_URL), the mock
 * listings stand in, with a warning, so the site still builds.
 */

import { cache } from 'react';
import { getListingBySlug, mockListings, type Listing } from '@snt/core';
import { feedFirstPage, listingBySlug, liveListings, searchPage } from '@snt/api/listings';
import { FEED_PAGE, type FeedPage, type SearchPage } from './feedPage';
import type { SearchQuery } from '@/components/searchParams';
import type { FeedFilterParams } from '@/components/feedFilterParams';
import { unstable_cache } from 'next/cache';

/** Each type and category's first page, kept for a minute, so the feed is
    built for the filter in the address without reading the database on
    every visit. */
const firstPageKept = unstable_cache(
  async (type?: 'sale' | 'swap' | 'request', category?: Exclude<FeedFilterParams['category'], 'all' | undefined>) =>
    feedFirstPage(FEED_PAGE, { type, category }),
  ['feed-first-page'],
  { revalidate: 60 },
);

export const feedListings = cache(async (): Promise<Listing[]> => {
  try {
    return (await liveListings()) as unknown as Listing[];
  } catch (error) {
    console.warn('Listings from the database failed; showing the mock ones.', error);
    return mockListings.filter((listing) => listing.status === 'live');
  }
});

/** The feed's first page, built on the server (the rest come as the person
    scrolls; see BrowseFeed). */
export const feedStart = cache(async (filters: FeedFilterParams = {}): Promise<FeedPage> => {
  try {
    return (await firstPageKept(
      filters.type && filters.type !== 'all' ? filters.type : undefined,
      filters.category && filters.category !== 'all' ? filters.category : undefined,
    )) as unknown as FeedPage;
  } catch (error) {
    console.warn('The feed from the database failed; showing the mock listings.', error);
    return { listings: mockListings.filter((listing) => listing.status === 'live').slice(0, FEED_PAGE) };
  }
});

/** The first page of a search, built on the server (the rest come as the
    person scrolls; see SearchResults). */
export const searchStart = cache(async (search: SearchQuery): Promise<SearchPage | null> => {
  try {
    return (await searchPage({
      q: search.q,
      type: search.type === 'all' ? undefined : search.type,
      category: search.category === 'all' ? undefined : search.category,
      min: search.min,
      max: search.max,
      limit: FEED_PAGE,
    })) as unknown as SearchPage;
  } catch (error) {
    console.warn('Search on the server failed; the browser will ask again.', error);
    return null;
  }
});

export const listingFor = cache(async (slug: string): Promise<Listing | undefined> => {
  try {
    return (await listingBySlug(slug)) as unknown as Listing | undefined;
  } catch (error) {
    console.warn('A listing from the database failed; showing the mock one.', error);
    return getListingBySlug(slug);
  }
});
