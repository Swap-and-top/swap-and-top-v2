'use client';

/**
 * My offers: the offers this user has made on other people's listings, one
 * list, newest first, with where each stands. Each says which listing it
 * went to and opens it. Offers on their own listings are on those listings
 * (My listings, where each card says how many are waiting), not here
 * (Hillary, 2026-12-22). An accepted offer shows the other person's number
 * and a way into WhatsApp.
 */

import {
  getListing,
  offersMadeBy,
  takesOffers,
  useOfferStore,
  useSessionStore,
} from '@snt/core';
import {
  AppHeader,
  EmptyState,
  ButtonLink,
  OfferCard,
  Screen,
  ScreenBody,
  SignInGate,
  TitleIcon,
} from '@snt/ui';
import { CashHandIcon } from '@snt/ui/icons';
import { ProfileShell } from '@/components/ProfileSide';
import styles from './page.module.css';
import Loading from './loading';

export default function OffersPage() {
  const offers = useOfferStore((store) => store.offers);
  const loaded = useOfferStore((store) => store.loaded);
  /** The signed in person; no one until they are. */
  const me = useSessionStore((state) => state.viewer?.id) ?? '';

  // Theirs, on listings still there that take offers.
  const made = offersMadeBy(offers, me).filter((offer) => {
    const listing = getListing(offer.listingId);
    return listing ? takesOffers(listing) : false;
  });

  // Signed in, the skeleton stays until the offers have come, so the page
  // never says there are none while they are on their way.
  if (me && !loaded) return <Loading />;

  return (
    <Screen>
      <ProfileShell>
        <AppHeader>
          <h1 className={styles.title}>
            <TitleIcon>
              <CashHandIcon size={18} filled={false} />
            </TitleIcon>
            My offers
          </h1>
        </AppHeader>

        <ScreenBody>
          <SignInGate>
            {made.length > 0 ? (
              <div className={styles.list}>
                {made.map((offer) => (
                  <OfferCard key={offer.id} offer={offer} view="made" withListing />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<CashHandIcon size={22} filled={false} />}
                title="No offers yet"
                body="Offers you make show here"
                action={
                  <ButtonLink href="/" variant="primary">
                    Browse listings
                  </ButtonLink>
                }
              />
            )}
          </SignInGate>
        </ScreenBody>
      </ProfileShell>
    </Screen>
  );
}
