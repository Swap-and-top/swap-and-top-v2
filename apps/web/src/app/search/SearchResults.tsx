'use client';

/**
 * Search results — the full list for a search, laid out like the feed: the
 * search bar, a heading that names the search with a "Filters" button beside
 * it, then the matching cards.
 *
 * The filters — category, listing type and a price range — open under the
 * heading and start closed. They narrow the list in place and are kept in the
 * address, so a refresh or a shared link lands on the same results. Tapping
 * the pill reopens the full-screen search to change the words.
 */

import { useEffect, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useLiveListings } from '@snt/core';
import {
  AppHeader,
  ButtonLink,
  EmptyState,
  ListingCard,
  SaleCardSkeleton,
  Screen,
  ScreenBody,
  SwapCardSkeleton,
  useSignInToPost,
} from '@snt/ui';
import { ListEnd } from '@/components/ListEnd';
import { FEED_PAGE, type SearchPage } from '@/lib/feedPage';
import { publicGet, QueryProblem } from '@/lib/query';
import { dedupe, useNearEnd } from '@/lib/useNearEnd';
import { FilterSide } from '../../components/FilterSide';
import { SearchEntry } from '../../components/SearchEntry';
import {
  QuotedQuery,
  SearchFilters,
  type SearchFilterValues,
} from '../../components/SearchFilters';
import { searchHref, type SearchQuery } from '../../components/searchParams';
import { SearchIcon } from '@snt/ui/icons';
import styles from './page.module.css';

export function SearchResults({
  initial,
  first,
}: {
  initial: SearchQuery;
  /** The first page for the search as it opened, built on the server; the
      rest, and the results once filters change, come from the API. */
  first: SearchPage | null;
}) {
  // Posting asks a guest to sign in first.
  const postGate = useSignInToPost('/post');
  const [filters, setFilters] = useState<SearchFilterValues>({
    category: initial.category,
    type: initial.type,
    min: initial.min,
    max: initial.max,
  });
  const { category, type, min, max } = filters;
  /** The filters start closed: the results come first. */
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Keep the address in step, in place — narrowing is not a new history entry.
  useEffect(() => {
    const next = searchHref({ q: initial.q, category, type, min, max });
    const current = window.location.pathname + window.location.search;
    if (next !== current) {
      window.history.replaceState(window.history.state, '', next);
    }
  }, [initial.q, category, type, min, max]);

  // The results a page at a time from the server, for the words and the
  // filters as they stand; as the search opened, the page built with it.
  const asOpened =
    category === initial.category && type === initial.type && min === initial.min && max === initial.max;
  const resultsQuery = useInfiniteQuery({
    queryKey: ['search', initial.q, category, type, min, max],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: String(FEED_PAGE), offset: String(pageParam) });
      if (initial.q) params.set('q', initial.q);
      if (type !== 'all') params.set('type', type);
      if (category !== 'all') params.set('category', category);
      if (min) params.set('min', min);
      if (max) params.set('max', max);
      return publicGet<SearchPage>(`/search?${params}`);
    },
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextOffset,
    initialData: asOpened && first ? { pages: [first], pageParams: [0] } : undefined,
    staleTime: 60_000,
  });
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = resultsQuery;
  const total = resultsQuery.data?.pages[0]?.total ?? 0;
  // What owners have since paused or sold drops out at once.
  const results = useLiveListings(dedupe(resultsQuery.data?.pages.flatMap((page) => page.listings) ?? []));
  // After a page that did not come, only Try again asks again.
  const end = useNearEnd(() => {
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage();
  });

  return (
    <Screen>
      <div className={styles.page}>
        {/* From 768px up: the filters down the left, as the feed's categories. */}
        <div className={styles.side}>
          <FilterSide
            className={styles.sideCard}
            values={filters}
            onChange={(change) =>
              setFilters((current) => ({ ...current, ...change }))
            }
          />
        </div>
        {/* From 768px up the search is in the header's bar, showing the
            search on screen; below that, under the header. */}
        <AppHeader
          search={
            <SearchEntry
              inHeader
              query={initial.q}
              category={category}
              type={type}
              min={min}
              max={max}
            />
          }
        >
          <SearchEntry
            query={initial.q}
            category={category}
            type={type}
            min={min}
            max={max}
          />
        </AppHeader>

        <ScreenBody>
          <div className={styles.heading}>
            <SearchFilters
              heading={
                initial.q ? (
                  <>
                    Search results for <QuotedQuery q={initial.q} bold />
                  </>
                ) : (
                  'All listings'
                )
              }
              count={total}
              open={filtersOpen}
              onToggle={() => setFiltersOpen((current) => !current)}
              values={filters}
              onChange={(change) =>
                setFilters((current) => ({ ...current, ...change }))
              }
            />
          </div>

          {resultsQuery.isError && !resultsQuery.data ? (
            <QueryProblem error={resultsQuery.error} onRetry={() => void resultsQuery.refetch()} />
          ) : results.length > 0 || resultsQuery.isPending ? (
            <>
              <div className={styles.feed} aria-busy={resultsQuery.isPending || isFetchingNextPage}>
                {results.map((listing) => (
                  <ListingCard key={listing.id} listing={listing} />
                ))}
                {resultsQuery.isPending || isFetchingNextPage ? (
                  <>
                    <SaleCardSkeleton />
                    <SwapCardSkeleton />
                  </>
                ) : null}
              </div>
              {/* A blue loading circle under the next page's cards, or Try
                  again if it did not come. */}
              <ListEnd
                loading={isFetchingNextPage}
                failed={isFetchNextPageError}
                error={resultsQuery.error}
                onRetry={() => void fetchNextPage()}
              />
              {/* Watched: coming near it asks for the next page. */}
              <div ref={end} aria-hidden />
            </>
          ) : (
            // A dead end becomes a lead.
            <EmptyState
              icon={<SearchIcon size={22} />}
              title="No listings found"
              body="Try different words or filters"
              action={
                // Green like the post button in the bottom menu, no border.
                <ButtonLink href="/post" variant="primary" {...postGate}>
                  Add new listing
                </ButtonLink>
              }
            />
          )}
        </ScreenBody>
      </div>
    </Screen>
  );
}
