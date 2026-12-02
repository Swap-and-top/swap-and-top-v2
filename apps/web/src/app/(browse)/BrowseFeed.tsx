'use client';

/**
 * Browse — the feed.
 *
 * One stream carrying every listing type, narrowed by a scrolling category chip
 * row and then by listing type. There are no separate pages for sale, swap
 * and wanted; thin inventory split three ways produces three dead-looking
 * feeds — the types switch the view over one feed, they do not switch route.
 *
 * From 768px up the categories are a menu down the left that stays in
 * view (CategorySide), not the row of pills.
 *
 * The four types are a tab row above the listings from tablet up, where it
 * sticks to the top as the feed scrolls. On a phone they are the bottom bar
 * instead, and the tab row is not shown.
 *
 * Design: the one page of `Swap & Top v2 Design.pdf`.
 */

import { useEffect, useRef, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import {
  CATEGORY_LABELS,
  filterFeed,
  interleaveSponsored,
  useLiveListings,
  useViewerId,
  type Category,
  type TypeFilter,
} from '@snt/core';
import {
  AppHeader,
  BottomNav,
  ButtonLink,
  Chip,
  ChipRow,
  EmptyState,
  ListingCard,
  SaleCardSkeleton,
  Screen,
  ScreenBody,
  SwapCardSkeleton,
  Tabs,
  WantedCardSkeleton,
  type TabItem,
  useSignInToPost,
} from '@snt/ui';
import { BinocularsIcon, GridIcon, SwapIcon, TagIcon } from '@snt/ui/icons';
import type { FeedFilterParams } from '@/components/feedFilterParams';
import { SearchEntry } from '@/components/SearchEntry';
import { useFeedFiltersInUrl } from '@/components/useFeedFiltersInUrl';
import { FEED_PAGE, type FeedPage } from '@/lib/feedPage';
import { publicGet, QueryProblem } from '@/lib/query';
import { dedupe, useNearEnd } from '@/lib/useNearEnd';
import { CategorySide } from './CategorySide';
import styles from './page.module.css';

export const CATEGORIES: (Category | 'all')[] = [
  'all',
  'phones',
  'laptops',
  'desktops',
  'consoles',
  'parts',
  'accessories',
  'other',
];

export const TYPES: TabItem<TypeFilter>[] = [
  // The same icons as the bottom bar that carries these on a phone, outlined,
  // each on its tile (see Tabs): the active tab's tile fills with the blue.
  { value: 'all', label: 'All Types', icon: <GridIcon size={16} /> },
  { value: 'swap', label: 'Swaps', icon: <SwapIcon size={16} /> },
  { value: 'sale', label: 'For Sale', icon: <TagIcon size={16} /> },
  { value: 'request', label: 'Wanted', icon: <BinocularsIcon size={16} /> },
];

/** The placeholder cards while a page comes: only the chosen type's, and
    for all types mostly for sale, as the feed usually is. */
const PLACEHOLDERS = {
  all: [SaleCardSkeleton, SwapCardSkeleton, SaleCardSkeleton],
  sale: [SaleCardSkeleton, SaleCardSkeleton, SaleCardSkeleton],
  swap: [SwapCardSkeleton, SwapCardSkeleton, SwapCardSkeleton],
  request: [WantedCardSkeleton, WantedCardSkeleton, WantedCardSkeleton],
} as const;

/** The feed. Its server half, page.tsx, reads the filters from the address. */
export function BrowseFeed({
  initial,
  first,
}: {
  initial: FeedFilterParams;
  /** The feed's first page for the filters in `initial`, built on the
      server; the rest, and any other filter, come from the API. */
  first: FeedPage;
}) {
  // The type and category live in the address too, so a refresh keeps them.
  const { category, type, setCategory, setType, reset } =
    useFeedFiltersInUrl(initial);
  const stickyTop = useStickyTabsOffset();
  // Posting asks a guest to sign in first; the filters clear as they go.
  const postGate = useSignInToPost('/post', reset);

  // The feed a page at a time (FEED_PAGE), for the type and category chosen.
  // For the ones the address named, the first page is the one the server
  // built with the page.
  const asBuilt = type === (initial.type ?? 'all') && category === (initial.category ?? 'all');
  const feedQuery = useInfiniteQuery({
    queryKey: ['feed', type, category],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: String(FEED_PAGE) });
      if (type !== 'all') params.set('type', type);
      if (category !== 'all') params.set('category', category);
      if (pageParam) params.set('cursor', pageParam);
      return publicGet<FeedPage>(`/listings?${params}`);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor,
    initialData: asBuilt ? { pages: [first], pageParams: [undefined] } : undefined,
    staleTime: 60_000,
  });
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = feedQuery;
  const listings = dedupe(feedQuery.data?.pages.flatMap((page) => page.listings) ?? []);
  // Near the end (two screens away), the next page is asked for, so on a
  // normal connection the person never reaches the bottom.
  const end = useNearEnd(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  });

  const viewer = useViewerId();
  // Your own listings are not in your feed: they are under My listings.
  const live = useLiveListings(listings);
  const others = live.filter((listing) => listing.ownerId !== viewer);
  const filtered = filterFeed(others, { category, type });
  /** Sponsored listings are interleaved and labelled, never sorted to the top. */
  const feed = interleaveSponsored(filtered);

  return (
    <Screen>
      <div className={styles.page}>
        {/* From 768px up the categories are down the left instead. */}
        <CategorySide categories={CATEGORIES} active={category} onChange={setCategory} />
        {/* Search, category and type sit under the brand header. From tablet up
            the whole block sticks, pulled up so only the type tabs stay in view
            while the feed scrolls. On a phone it scrolls away: the types are in
            the bottom bar. */}
        <div
          ref={stickyTop.ref}
          className={styles.stickyHeader}
          // Until measured, the stylesheet's own pull up holds.
          style={stickyTop.offset ? { top: stickyTop.offset } : undefined}
        >
          <AppHeader>
            {/* Opens the full-screen search over this page. */}
            <SearchEntry />

            <div className={styles.chips}>
              <ChipRow fill label="Filter by category">
                {CATEGORIES.map((value) => (
                  <Chip
                    key={value}
                    selected={category === value}
                    onClick={() => setCategory(value)}
                  >
                    {value === 'all' ? 'All' : CATEGORY_LABELS[value]}
                  </Chip>
                ))}
              </ChipRow>
            </div>

            {/* Type is a tab bar, not a chip row: the four values are exhaustive
                and mutually exclusive, so they should read as one control
                switching the view rather than as four independent toggles.
                Hidden on a phone, where the bottom bar carries them. */}
            <Tabs
              fill
              tabs={TYPES}
              active={type}
              onChange={setType}
              label="Filter by listing type"
            />
          </AppHeader>
        </div>

        <ScreenBody>
          {feedQuery.isError && !feedQuery.data ? (
            <QueryProblem error={feedQuery.error} onRetry={() => void feedQuery.refetch()} />
          ) : feed.length > 0 || feedQuery.isPending || hasNextPage ? (
            <>
            <div className={styles.feed} aria-busy={feedQuery.isPending || isFetchingNextPage}>
              {feed.map((listing) => (
                <ListingCard key={listing.id} listing={listing} />
              ))}
              {/* While a page is coming: cards in its place, as the page's
                  own loading shows. */}
              {feedQuery.isPending || isFetchingNextPage
                ? PLACEHOLDERS[type]
                    .slice(0, feedQuery.isPending ? 3 : 2)
                    .map((Card, i) => <Card key={i} />)
                : null}
            </div>
            {/* Watched: coming near it asks for the next page. */}
            <div ref={end} aria-hidden />
            </>
          ) : (
            <EmptyState
              title="Nothing here yet"
              body="No listings match those filters. Clear them, or post what you are looking for and let stores come to you."
              action={
                <ButtonLink href="/post" variant="primary" {...postGate}>
                  Post what you are looking for
                </ButtonLink>
              }
            />
          )}
        </ScreenBody>
      </div>

      {/* On a phone the listing types are here, not in the tab row. */}
      <BottomNav type={type} onType={setType} />
    </Screen>
  );
}

/**
 * How far to pull the sticky header up so that only its type tabs — and a
 * little room above them — remain on screen. Re-measured whenever the
 * header changes size, e.g. on rotation.
 */
function useStickyTabsOffset() {
  const ref = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    const wrapper = ref.current;
    const tabs = wrapper?.querySelector<HTMLElement>('[role="tablist"]');
    if (!wrapper || !tabs) return;

    const measure = () => {
      const breathingRoom = 8;
      const tabsTop =
        tabs.getBoundingClientRect().top - wrapper.getBoundingClientRect().top;
      setOffset(-Math.max(0, tabsTop - breathingRoom));
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, []);

  return { ref, offset };
}

