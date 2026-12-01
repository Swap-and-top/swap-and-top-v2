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

import { useSessionStore } from '@snt/core';
import { AppHeader, ButtonLink, ListGroup, ListRow, Screen, ScreenBody, SignInGate, Stack, TitleIcon } from '@snt/ui';
import { StorefrontIcon } from '@snt/ui/icons';
import Loading from './loading';
import styles from './page.module.css';

/** One empty list, so a guest's stores are the same each time they are read. */
const NO_STORES: never[] = [];

export default function MyStoresPage() {
  const stores = useSessionStore((state) => state.viewer?.stores ?? NO_STORES);
  const signedIn = useSessionStore((state) => state.signedIn);
  const known = useSessionStore((state) => Boolean(state.viewer));

  if (signedIn && !known) return <Loading />;

  return (
    <Screen>
      <AppHeader>
        <h1 className={styles.title}>
          <TitleIcon>
            <StorefrontIcon size={18} />
          </TitleIcon>
          My stores
        </h1>
      </AppHeader>

      <ScreenBody>
        <SignInGate>
          <Stack gap={6}>
            {stores.length ? (
              <ListGroup>
                {stores.map((store) => (
                  <ListRow
                    key={store.id}
                    href={store.paidUntil ? `/console/stock?store=${store.id}` : `/me/stores/${store.id}`}
                    icon={<StorefrontIcon size={19} />}
                    label={store.name}
                    value={
                      store.paidUntil
                        ? `Paid until ${store.paidUntil}`
                        : store.role === 'owner'
                          ? 'Free store'
                          : 'Staff'
                    }
                  />
                ))}
              </ListGroup>
            ) : (
              <p className={styles.none}>You have no stores yet. Opening one is free.</p>
            )}
            <ButtonLink href="/me" variant="secondary" block>
              Back to my profile
            </ButtonLink>
          </Stack>
        </SignInGate>
      </ScreenBody>
    </Screen>
  );
}
