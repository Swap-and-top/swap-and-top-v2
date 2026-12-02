'use client';

/**
 * For lists that come a page at a time (the feed, search results): a ref
 * for an element after the list that asks for the next page as it comes
 * near, and listings kept once each.
 */

import { useEffect, useRef } from 'react';
import type { Listing } from '@snt/core';

/** Listings once each, the first time they come (a page can repeat one
    that moved while the person scrolled). */
export function dedupe(listings: Listing[]): Listing[] {
  const seen = new Set<string>();
  return listings.filter((listing) => (seen.has(listing.id) ? false : (seen.add(listing.id), true)));
}

/**
 * A ref for an element at the end of the feed: `onNear` runs whenever it
 * comes within two screens of the bottom of the window.
 */
export function useNearEnd(onNear: () => void) {
  const ref = useRef<HTMLDivElement | null>(null);
  const latest = useRef(onNear);
  latest.current = onNear;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const watcher = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) latest.current();
      },
      { rootMargin: '0px 0px 200% 0px' },
    );
    watcher.observe(el);
    return () => watcher.disconnect();
  });
  return ref;
}
