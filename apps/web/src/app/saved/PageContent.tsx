'use client';

/**
 * Saved: the listings someone has starred, to watch for a price drop or a
 * sale. Swaps and wanted posts too, not only things to buy.
 *
 * The listings' own cards, as in the feed (Hillary, 2026-12-22), a price
 * drop shown as the card shows it. A saved listing that has gone stays,
 * faded a little under a band saying so ("Sold on 3 Dec", or "Gone"),
 * rather than vanishing, so the viewer understands what happened.
 *
 * Wireframe artboard: `Saved`.
 */

import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import {
  useSavedStore,
  useSessionStore,
  type Listing,
} from '@snt/core';
import {
  AppHeader,
  ButtonLink,
  EmptyState,
  ListingCard,
  SaleCardSkeleton,
  Screen,
  ScreenBody,
  ScreenTitle,
  SwapCardSkeleton,
  Tabs,
  TabsSkeleton,
  type TabItem,
  SignInGate,
} from '@snt/ui';
import { apiGet } from '@/lib/query';
import { SaveStarIcon } from '@snt/ui/icons';
import { ProfileShell } from '@/components/ProfileSide';
import { doneWords } from '@/components/listing/doneWords';
import styles from './page.module.css';

type SavedTab = 'all' | 'available' | 'gone';

function isGone(listing: Listing): boolean {
  return listing.status !== 'live' && listing.status !== 'draft';
}

export default function SavedPage() {
  const { ids } = useSavedStore();
  const [tab, setTab] = useState<SavedTab>('all');
  const viewerId = useSessionStore((state) => state.viewer?.id);
  /** The saved listings themselves, from the API (GET /api/me/saved); null
      until it answers, while the page shows its skeleton rather than
      "Nothing saved yet". */
  // The saved listings in full, through TanStack Query; which are saved,
  // and in what order, is the saved store's.
  const query = useQuery({
    queryKey: ['me', viewerId, 'saved'],
    queryFn: () => apiGet<{ listings: Listing[] }>('/me/saved').then((data) => data.listings),
    enabled: Boolean(viewerId),
    meta: { toast: true },
  });
  const listings = query.data ?? (query.isError ? [] : null);

  // One unsaved here stays until the page is left, its star empty, so a
  // tap by mistake can be put right with another (Hillary, 2026-12-22):
  // every id seen on this visit, newest first, and every listing loaded.
  const seen = useRef<string[]>([]);
  const fresh = ids.filter((id) => !seen.current.includes(id));
  if (fresh.length > 0) seen.current = [...fresh, ...seen.current];
  const loaded = useRef(new Map<string, Listing>());
  for (const listing of listings ?? []) loaded.current.set(listing.id, listing);

  // Saved a moment ago on another page, and not loaded here yet: the page
  // waits in its skeleton while it reloads, rather than showing "No saved
  // listings" or a list short of it (Hillary, 2026-12-22).
  const waiting =
    listings === null ||
    (query.isFetching && ids.some((id) => !loaded.current.has(id)));

  // In the order saved, newest first.
  const saved = seen.current
    .map((id) => loaded.current.get(id))
    .filter((listing): listing is Listing => listing !== undefined);

  const available = saved.filter((listing) => !isGone(listing));
  const gone = saved.filter(isGone);

  const tabs: TabItem<SavedTab>[] = [
    { value: 'all', label: 'All', count: saved.length },
    { value: 'available', label: 'Available', count: available.length },
    { value: 'gone', label: 'Gone', count: gone.length },
  ];

  const shown =
    tab === 'available' ? available : tab === 'gone' ? gone : saved;

  return (
    <Screen>
      <ProfileShell>
      <AppHeader>
        <ScreenTitle icon={<SaveStarIcon size={18} />}>Saved listings</ScreenTitle>
        {/* While the saved listings load: the page's own skeleton, as
            loading.tsx has it. */}
        {waiting ? (
          <TabsSkeleton widths={[40, 76, 54]} />
        ) : (
          <Tabs tabs={tabs} active={tab} onChange={setTab} label="Saved listings" />
        )}
      </AppHeader>

      <ScreenBody>
        <SignInGate>
          {waiting ? (
            <div className={styles.list}>
              <SaleCardSkeleton />
              <SwapCardSkeleton />
            </div>
          ) : shown.length > 0 ? (
            <div className={styles.list}>
              {shown.map((listing) =>
                isGone(listing) ? (
                  <div key={listing.id} className={styles.gone}>
                    <ListingCard
                      listing={listing}
                      band={listing.status === 'sold' ? doneWords(listing) : 'Gone'}
                    />
                  </div>
                ) : (
                  <ListingCard key={listing.id} listing={listing} />
                ),
              )}
            </div>
          ) : (
            <EmptyState
              icon={<SaveStarIcon size={22} />}
              title="No saved listings"
              body={
                <>
                  {/* Tap up to a tablet, click on a laptop (Hillary,
                      2026-12-22). */}
                  <span className={styles.tap}>Tap</span>
                  <span className={styles.click}>Click</span> Save on any
                  listing to add it here
                </>
              }
              action={<ButtonLink href="/" variant="secondary">Browse listings</ButtonLink>}
            />
          )}
        </SignInGate>
      </ScreenBody>

    </ProfileShell>
    </Screen>
  );
}
