'use client';

/**
 * A free store's own page, opened from My stores: a store with no pass has
 * no Store console, so its listings are looked after here
 * (docs/product/accounts-and-stores.md, "When a pass ends"). Its listings
 * as in My listings (GET /api/me/listings?store=<id>), each opening to its
 * page with the tools to pause, mark sold, edit or delete it; for the
 * owner, Get a store pass and Edit store details. A store with a pass opens
 * its Store console from My stores instead, and from here too.
 *
 * Opening a store lands here: first Get a store pass (a free store's
 * owner), then Add a listing (posting as the store), Share store link and
 * View as buyer, and how many of its listings
 * are live against a free store's limit.
 */

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  FREE_STORE_LIMIT,
  statusOf,
  useListingStatusStore,
  useSessionStore,
  type Listing,
} from '@snt/core';
import {
  AppHeader,
  Button,
  ButtonLink,
  ListingCard,
  Screen,
  ScreenBody,
  shareLink,
  SignInGate,
  Stack,
  startPageLoad,
  SwapCardSkeleton,
  WantedCardSkeleton,
  TitleIcon,
} from '@snt/ui';
import { StatusTag } from '@/components/listing/OwnerTools';
import { StorePassSheet } from '@/components/StorePassSheet';
import { apiGet, publicGet, QueryProblem } from '@/lib/query';
import { StoreProgress } from '@/components/StoreProgress';
import { postStart } from '@/components/PostAs';
import listStyles from '../../listings/page.module.css';
import Loading from './loading';
import styles from '../page.module.css';
import { StorefrontIcon } from '@snt/ui/icons';
import { doneWords } from '@/components/listing/doneWords';

export default function MyStorePage({ id }: { id: string }) {
  const viewer = useSessionStore((state) => state.viewer);
  const store = viewer?.stores.find((s) => s.id === id);
  const owner = store?.role === 'owner';
  const [buying, setBuying] = useState(false);
  const changes = useListingStatusStore((state) => state.changes);
  const router = useRouter();

  /** Posting, as this store: chosen here, by pressing Add a listing. */
  function addItem() {
    if (!store) return;
    startPageLoad();
    router.push(postStart(store.id));
  }

  const listings = useQuery({
    queryKey: ['me', viewer?.id, 'store', id, 'listings'],
    queryFn: () =>
      apiGet<{ listings: Listing[] }>(`/me/listings?store=${encodeURIComponent(id)}`).then((data) => data.listings),
    enabled: Boolean(store),
  });
  // Deleted ones are gone for good, and staff removals are not listed here.
  const shown = (listings.data ?? []).filter((listing) => {
    const status = statusOf(listing, changes);
    return status !== 'withdrawn' && status !== 'removed';
  });
  /** For its owner: what is filled in, for how far its details are done. */
  const details = useQuery({
    queryKey: ['store', store?.slug, 'page'],
    queryFn: () =>
      publicGet<{ description: string; openingHours: string; categories?: string[] }>(
        `/stores/${encodeURIComponent(store!.slug)}`,
      ),
    enabled: Boolean(store && owner),
  });
  /** Its details not all in yet: the progress card shows, with its own way
      to Edit store details, so the plain button does not show twice. */
  const finishing = Boolean(
    owner &&
      details.data &&
      (!store?.logo ||
        !details.data.description.trim() ||
        !details.data.openingHours.trim() ||
        !(details.data.categories ?? []).length),
  );
  /** Live and for sale or swap: what the free store's limit counts. */
  /** Who they are, then the store's listings (and, for its owner, its
      details): the skeleton until all are in, then the page at once. */
  const signedIn = useSessionStore((state) => state.signedIn);
  const waiting =
    signedIn &&
    (!viewer ||
      (store && !listings.data && !listings.isError) ||
      (store && owner && !details.data && !details.isError));
  const live = shown.filter(
    (listing) => statusOf(listing, changes) === 'live' && (listing.type === 'sale' || listing.type === 'swap'),
  ).length;

  if (waiting) return <Loading />;

  return (
    <Screen>
      <AppHeader>
        <h1 className={styles.title}>
          <TitleIcon>
            <StorefrontIcon size={18} />
          </TitleIcon>
          {store?.name ?? 'My store'}
          {/* What kind of store, beside its name: free until it has a pass.
              For its owner it opens the store pass, so the way to one is
              always beside the name. */}
          {store && !store.paidUntil ? (
            owner ? (
              <button type="button" className={styles.freePill} onClick={() => setBuying(true)}>
                Free store
              </button>
            ) : (
              <span className={styles.freePill}>
                Free store
              </span>
            )
          ) : null}
        </h1>
      </AppHeader>

      <ScreenBody>
        <SignInGate>
          {viewer && !store ? (
            <Stack gap={6}>
              <p className={styles.none}>This store is not one of yours.</p>
              <ButtonLink href="/me/stores" variant="secondary" block>
                Back to My stores
              </ButtonLink>
            </Stack>
          ) : (
            <Stack gap={6}>
              {/* First, while its details are not all in: how far along. */}
              {store && owner && details.data ? (
                <StoreProgress
                  name={store.name}
                  slug={store.slug}
                  logo={store.logo}
                  description={details.data.description}
                  openingHours={details.data.openingHours}
                  hasCategories={(details.data.categories ?? []).length > 0}
                />
              ) : null}
              {/* Then, for a free store's owner, the store pass on its own:
                  how much of the free limit is used, what a pass does, and
                  the button, together. Anyone else gets the plain line. */}
              {store && owner && !store.paidUntil ? (
                <section className={styles.passCard} aria-label="Store pass">
                  <div className={styles.passText}>
                    <span className={styles.passTitle}>
                      {live} of {FREE_STORE_LIMIT} listings live
                    </span>
                    <span className={styles.passWhy}>A store pass lifts the limit and opens the Store console.</span>
                  </div>
                  <Button className={styles.passButton} onClick={() => setBuying(true)}>
                    Get a store pass
                  </Button>
                </section>
              ) : store ? (
                <p className={styles.lead}>
                  {store.paidUntil
                    ? `Paid until ${store.paidUntil}.`
                    : `A free store: up to ${FREE_STORE_LIMIT} listings live. The Store console opens once the owner gets a store pass.`}
                </p>
              ) : null}
              {/* The store's own work: Add a listing across the width, then
                  sharing it and seeing it as buyers do, side by side. */}
              {store ? (
                <>
                  <Button block onClick={addItem}>
                    Add a listing
                  </Button>
                  <div className={styles.actions}>
                    <Button
                      variant="secondary"
                      onClick={() =>
                        void shareLink({ title: store.name, url: `${window.location.origin}/store/${store.slug}` })
                      }
                    >
                      Share store link
                    </Button>
                    <ButtonLink href={`/store/${store.slug}`} variant="secondary">
                      View as buyer
                    </ButtonLink>
                  </div>
                </>
              ) : null}
              {store?.paidUntil ? (
                <ButtonLink href={`/console/stock?store=${store.id}`} variant="secondary" block>
                  Open Store console
                </ButtonLink>
              ) : owner && store && !finishing ? (
                <ButtonLink href={`/store/${store.slug}/edit`} variant="secondary" block>
                  Edit store details
                </ButtonLink>
              ) : null}

              <h2 className={styles.section}>
                Store listings
              </h2>
              {listings.isError ? (
                <QueryProblem error={listings.error} onRetry={() => void listings.refetch()} />
              ) : !listings.data ? (
                <div className={listStyles.list}>
                  <WantedCardSkeleton />
                  <SwapCardSkeleton />
                </div>
              ) : shown.length ? (
                <div className={listStyles.list}>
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
                      <div key={listing.id} className={listStyles.down}>
                        <StatusTag listing={listing} />
                        <div className={listStyles.downCard}>
                          <ListingCard listing={listing} />
                        </div>
                      </div>
                    ),
                  )}
                </div>
              ) : (
                <p className={styles.none}>
                  Nothing listed yet. Add your first item, then share your store’s link on your WhatsApp
                  status.
                </p>
              )}

              {/* The way back, small and centred at the foot: it carries less
                  weight than the store's own buttons above. */}
              <div className={styles.back}>
                <ButtonLink href="/me/stores" variant="secondary" size="sm">
                  Back to My stores
                </ButtonLink>
              </div>
            </Stack>
          )}
        </SignInGate>
      </ScreenBody>
      {buying && store ? <StorePassSheet store={store} onClose={() => setBuying(false)} /> : null}
    </Screen>
  );
}
