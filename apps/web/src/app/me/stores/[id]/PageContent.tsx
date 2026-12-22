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
 * Opening a store lands here (Hillary, 2026-12-22): the store first (logo,
 * name, link, and small Share link, View as buyer and Edit or Store
 * console), its setup progress while details are missing, its listings
 * under a heading with Add new listing. A free store's owner gets how many
 * listings are live and Get a store pass in a pale panel in the store card.
 */

import { BackButton } from '@/components/BackButton';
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
  EmptyState,
  ListingCard,
  Screen,
  ScreenBody,
  shareLink,
  SignInGate,
  StoreMark,
  Stack,
  startPageLoad,
  SwapCardSkeleton,
  WantedCardSkeleton,
  TitleIcon,
} from '@snt/ui';
import { StatusTag } from '@/components/listing/OwnerTools';
import { PASS_CHEAPEST, StorePassSheet } from '@/components/StorePassSheet';
import { apiGet, publicGet, QueryProblem } from '@/lib/query';
import { StoreProgress } from '@/components/StoreProgress';
import { postStart } from '@/components/PostAs';
import listStyles from '../../listings/page.module.css';
import Loading from './loading';
import styles from '../page.module.css';
import {
  ConsoleIcon,
  EyeIcon,
  ListingsIcon,
  PencilIcon,
  PlusIcon,
  ShareIcon,
  StorefrontIcon,
} from '@snt/ui/icons';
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
              {/* The store itself first (Hillary, 2026-12-22): its logo,
                  name and link, with its small buttons in the card. */}
              {store ? (
                <section className={styles.storeHead} aria-label={store.name}>
                  <div className={styles.storeHeadRow}>
                    <StoreMark initials={initialsOf(store.name)} logo={store.logo} size={56} />
                    <div className={styles.storeText}>
                      <span className={styles.storeName}>{store.name}</span>
                      <span className={styles.storeFacts}>
                        {store.paidUntil ? `Store pass until ${store.paidUntil}` : `/store/${store.slug}`}
                      </span>
                    </div>
                  </div>
                  <div className={styles.storeButtons}>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        void shareLink({ title: store.name, url: `${window.location.origin}/store/${store.slug}` })
                      }
                    >
                      <ShareIcon size={16} />
                      Share link
                    </Button>
                    <ButtonLink href={`/store/${store.slug}`} variant="secondary" size="sm">
                      <EyeIcon size={16} />
                      View as buyer
                    </ButtonLink>
                    {store.paidUntil ? (
                      <ButtonLink href={`/console/stock?store=${store.id}`} variant="secondary" size="sm">
                        <ConsoleIcon size={16} />
                        Store console
                      </ButtonLink>
                    ) : owner && !finishing ? (
                      <ButtonLink href={`/store/${store.slug}/edit`} variant="secondary" size="sm">
                        <PencilIcon size={16} />
                        Edit
                      </ButtonLink>
                    ) : null}
                  </div>
                  {/* A free store's owner: how much of the limit is used, and
                      the store pass, at the top, as the main thing to do
                      next (Hillary, 2026-12-22): a pale panel inside the
                      card. */}
                  {owner && !store.paidUntil ? (
                    <div className={styles.passPanel}>
                      <div className={styles.passText}>
                        {/* What they gain, not the limit; at the limit, said
                            so (Hillary, 2026-12-22). */}
                        <span className={styles.passTitle}>
                          {live >= FREE_STORE_LIMIT
                            ? `${live} of ${FREE_STORE_LIMIT} listings used`
                            : `Free store · ${live} of ${FREE_STORE_LIMIT} listings`}
                        </span>
                        <span className={styles.passWhy}>
                          Get unlimited listings and lead alerts from as little as {PASS_CHEAPEST}
                        </span>
                      </div>
                      <Button className={styles.passButton} onClick={() => setBuying(true)}>
                        Get a store pass
                      </Button>
                    </div>
                  ) : null}
                </section>
              ) : null}

              {/* Then, while its details are not all in: how far along. */}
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

              {/* Its listings, with how many are live against a free
                  store's limit, and Add new listing on the same line. */}
              <div className={styles.listHead}>
                <h2 className={styles.listTitle}>
                  Listings
                  {/* The count here only for someone who is not the owner:
                      the owner's is in the store card. */}
                  {store && !store.paidUntil && !owner ? (
                    <span className={styles.listCount}>
                      {live} of {FREE_STORE_LIMIT} live
                    </span>
                  ) : null}
                </h2>
                {store && shown.length ? (
                  <Button size="sm" onClick={addItem}>
                    <PlusIcon size={16} />
                    Add new listing
                  </Button>
                ) : null}
              </div>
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
                // Empty, as the other pages are: icon, title, a short line,
                // and the one Add new listing.
                <EmptyState
                  icon={<ListingsIcon size={22} filled={false} />}
                  title="No listings yet"
                  body="Add one, then share your store link"
                  action={
                    store ? (
                      <Button onClick={addItem}>Add new listing</Button>
                    ) : undefined
                  }
                />
              )}

              <BackButton href="/me/stores">Back to My stores</BackButton>
            </Stack>
          )}
        </SignInGate>
      </ScreenBody>
      {buying && store ? <StorePassSheet store={store} onClose={() => setBuying(false)} /> : null}
    </Screen>
  );
}

/** "ABC Gadgets" gives "AG", for a store with no logo. */
function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part.replace(/[^\p{L}]/gu, '').charAt(0))
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}
