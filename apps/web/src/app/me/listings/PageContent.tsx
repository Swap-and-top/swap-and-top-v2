'use client';

/**
 * My listings: everything the current user has posted, as feed cards.
 *
 * Their own posts are kept out of the feeds, so this is where they find
 * them. Read from the API (GET /api/me/listings) once they are signed in;
 * what they have since paused, sold or deleted here shows at once. Opening one shows it as the owner sees it: "Your listing", how it is
 * doing, and its offers, in place of a buyer's actions.
 */

import { useState } from 'react';
import {
  statusOf,
  useListingStatusStore,
  useSessionStore,
  type Listing,
} from '@snt/core';
import {
  AppHeader,
  ButtonLink,
  EmptyState,
  ListingCard,
  Screen,
  ScreenBody,
  SignInGate,
  SwapCardSkeleton,
  Tabs,
  WantedCardSkeleton,
  type TabItem,
  TitleIcon,
} from '@snt/ui';
import { useMyListings } from '@/lib/myListings';
import { StatusTag } from '../../../components/listing/OwnerTools';
import styles from './page.module.css';
import { ListingsIcon } from '@snt/ui/icons';
import { doneWords } from '@/components/listing/doneWords';
import { ProfileShell } from '@/components/ProfileSide';

/** The same split as the feed's types: swaps, things for sale, wanted. */
type View = 'all' | 'swap' | 'sale' | 'wanted';

const viewOf = (listing: Listing): Exclude<View, 'all'> =>
  listing.type === 'swap'
    ? 'swap'
    : listing.type === 'request'
      ? 'wanted'
      : 'sale';

export default function MyListingsPage() {
  const [view, setView] = useState<View>('all');
  const changes = useListingStatusStore((state) => state.changes);
  const viewerId = useSessionStore((state) => state.viewer?.id);
  /** Theirs, from the API; null until it answers. */
  const posted = useMyListings(viewerId);

  // Deleted ones are gone for good, and staff removals are not listed here.
  const mine = (posted ?? []).filter((listing) => {
    const status = statusOf(listing, changes);
    return status !== 'withdrawn' && status !== 'removed';
  });
  const shown =
    view === 'all' ? mine : mine.filter((listing) => viewOf(listing) === view);
  const countOf = (kind: Exclude<View, 'all'>) =>
    mine.filter((listing) => viewOf(listing) === kind).length;

  const views: TabItem<View>[] = [
    { value: 'all', label: 'All', count: mine.length },
    { value: 'swap', label: 'Swaps', count: countOf('swap') },
    { value: 'sale', label: 'For Sale', short: 'Sale', count: countOf('sale') },
    { value: 'wanted', label: 'Wanted', count: countOf('wanted') },
  ];

  return (
    <Screen>
      <ProfileShell>
      <AppHeader>
        <h1 className={styles.title}>
          <TitleIcon>
            <ListingsIcon size={18} filled={false} />
          </TitleIcon>
          My listings
        </h1>
        <Tabs
          fill
          tabs={views}
          active={view}
          onChange={setView}
          label="Which of your listings"
        />
      </AppHeader>

      <ScreenBody>
        <SignInGate>
          {posted === null ? (
            // As the page's own loading skeleton, while the API answers.
            <div className={styles.list}>
              <WantedCardSkeleton />
              <SwapCardSkeleton />
            </div>
          ) : shown.length > 0 ? (
            <div className={styles.list}>
              {shown.map((listing) =>
                statusOf(listing, changes) === 'live' ? (
                  <ListingCard key={listing.id} listing={listing} />
                ) : statusOf(listing, changes) === 'sold' ? (
                  // Sold, swapped or found: a band across its top saying so and
                  // when, the card as it was, opening as any card does.
                  <ListingCard key={listing.id} listing={listing} band={doneWords(listing)} />
                ) : (
                  // Paused or expired: said over the card, which is dimmed a
                  // little, as it is not in the feed.
                  <div key={listing.id} className={styles.down}>
                    <StatusTag listing={listing} />
                    <div className={styles.downCard}>
                      <ListingCard listing={listing} />
                    </div>
                  </div>
                ),
              )}
            </div>
          ) : (
            <EmptyState
              title="Nothing posted here yet"
              body="What you post shows here, and stays out of your own feed."
              action={<ButtonLink href="/post">Add New Listing</ButtonLink>}
            />
          )}
        </SignInGate>
      </ScreenBody>

    </ProfileShell>
    </Screen>
  );
}
