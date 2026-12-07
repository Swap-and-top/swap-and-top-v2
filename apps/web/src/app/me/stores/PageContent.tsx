'use client';

/**
 * My stores, opened from Me: each store the person owns or works for, one
 * row each. A tap opens a store with a pass in its Store console (its
 * details and pass are there, not on Me); a free store, which has no
 * console, on its own page here (`[id]`), with its listings.
 *
 * Until the API has said who they are, its skeleton (loading.tsx), never
 * "You have no stores yet" for a moment.
 */

import { BackButton } from '@/components/BackButton';
import { useSessionStore } from '@snt/core';
import Link from 'next/link';
import { AppHeader, ButtonLink, Screen, ScreenBody, SignInGate, Stack, StoreMark, TitleIcon } from '@snt/ui';
import { ChevronRightIcon, PlusIcon, StorefrontIcon } from '@snt/ui/icons';
import Loading from './loading';
import styles from './page.module.css';
import { ProfileShell } from '@/components/ProfileSide';

/** One empty list, so a guest's stores are the same each time they are read. */
const NO_STORES: never[] = [];

export default function MyStoresPage() {
  const stores = useSessionStore((state) => state.viewer?.stores ?? NO_STORES);
  const signedIn = useSessionStore((state) => state.signedIn);
  const known = useSessionStore((state) => Boolean(state.viewer));

  if (signedIn && !known) return <Loading />;

  return (
    <Screen>
      <ProfileShell>
      <AppHeader>
        {/* The heading, and on its right the way to open another store. */}
        <div className={styles.headRow}>
          <h1 className={styles.title}>
            <TitleIcon>
              <StorefrontIcon size={18} />
            </TitleIcon>
            My stores
          </h1>
          {signedIn ? (
            <ButtonLink href="/store/new" variant="secondary" size="sm">
              <PlusIcon size={14} aria-hidden />
              Open a store
            </ButtonLink>
          ) : null}
        </div>
      </AppHeader>

      <ScreenBody>
        <SignInGate>
          <Stack gap={6}>
            {stores.length ? (
              // A card for each store: its logo, its name and where it is,
              // then whether it is free or has a store pass.
              <div className={styles.storeList}>
                {stores.map((store) => {
                  const facts = [
                    store.location,
                    store.paidUntil ? `Paid until ${store.paidUntil}` : undefined,
                    store.role === 'staff' ? 'Staff' : undefined,
                  ].filter(Boolean);
                  return (
                    <Link
                      key={store.id}
                      href={store.paidUntil ? `/console/stock?store=${store.id}` : `/me/stores/${store.id}`}
                      className={styles.storeCard}
                    >
                      <StoreMark initials={initialsOf(store.name)} logo={store.logo} size={40} />
                      <span className={styles.storeText}>
                        <span className={styles.storeName}>{store.name}</span>
                        {facts.length ? <span className={styles.storeFacts}>{facts.join(' · ')}</span> : null}
                      </span>
                      <span className={styles.freePill}>{store.paidUntil ? 'Store pass' : 'Free store'}</span>
                      <ChevronRightIcon size={16} aria-hidden className={styles.chevron} />
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className={styles.none}>You have no stores yet. Opening one is free.</p>
            )}
            <BackButton href="/me">Back to my profile</BackButton>
          </Stack>
        </SignInGate>
      </ScreenBody>
    </ProfileShell>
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
