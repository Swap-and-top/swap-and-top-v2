'use client';

/**
 * Loading: search results. The search bar and the results heading are the
 * page's own, already holding what was searched; a bar stands for the count,
 * and cards in bones for the results, of the kind searched for.
 */

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  AppHeader,
  SaleCardSkeleton,
  Screen,
  ScreenBody,
  SwapCardSkeleton,
  WantedCardSkeleton,
} from '@snt/ui';
import { SearchEntry } from '@/components/SearchEntry';
import {
  QuotedQuery,
  SearchFilters,
  type SearchFilterValues,
} from '@/components/SearchFilters';
import { FilterSide } from '@/components/FilterSide';
import { parseSearchQuery } from '@/components/searchParams';
import styles from './page.module.css';

const CARDS = {
  all: [WantedCardSkeleton, SaleCardSkeleton, SwapCardSkeleton],
  sale: [SaleCardSkeleton],
  swap: [SwapCardSkeleton],
  request: [WantedCardSkeleton],
} as const;

/**
 * The address is read in its own boundary: a page built ahead of time has
 * none, so there the skeleton shows as for an empty search.
 */
export default function Loading() {
  return (
    <Suspense fallback={<SearchSkeleton params={{}} />}>
      <FromAddress />
    </Suspense>
  );
}

function FromAddress() {
  const params = useSearchParams();
  return <SearchSkeleton params={Object.fromEntries(params.entries())} />;
}

function SearchSkeleton({ params }: { params: Record<string, string> }) {
  const initial = parseSearchQuery(params);
  const [values, setValues] = useState<SearchFilterValues>({
    category: initial.category,
    type: initial.type,
    min: initial.min,
    max: initial.max,
  });
  const kinds = CARDS[initial.type];

  return (
    <Screen>
      <div className={styles.page}>
        {/* From 768px up: the filters down the left, as the feed's categories. */}
        <div className={styles.side}>
          <FilterSide
            className={styles.sideCard}
            values={values}
            onChange={(change) =>
              setValues((now) => ({ ...now, ...change }))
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
              category={initial.category}
              type={initial.type}
              min={initial.min}
              max={initial.max}
            />
          }
        >
          <SearchEntry
            query={initial.q}
            category={initial.category}
            type={initial.type}
            min={initial.min}
            max={initial.max}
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
              count="loading"
              open={false}
              onToggle={() => {}}
              values={values}
              onChange={(change) => setValues((now) => ({ ...now, ...change }))}
            />
          </div>

          <div className={styles.feed} aria-busy aria-label="Loading results">
            {Array.from({ length: 4 }).map((_, i) => {
              const Card = kinds[i % kinds.length]!;
              return <Card key={i} />;
            })}
          </div>
        </ScreenBody>
      </div>
    </Screen>
  );
}
