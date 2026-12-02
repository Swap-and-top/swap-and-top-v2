/**
 * The feed comes a page at a time: the home page builds the first one on
 * the server, and the browser asks for the next as the person scrolls,
 * before they reach the end (BrowseFeed).
 */

import type { Listing } from '@snt/core';

/** Listings per page: two or three screens on a phone or a laptop. */
export const FEED_PAGE = 20;

/** A page of the feed, as GET /api/listings answers. */
export type FeedPage = { listings: Listing[]; nextCursor?: string };

/** A page of search results, as GET /api/search answers. */
export type SearchPage = { listings: Listing[]; total: number; nextOffset?: number; terms: string[] };
