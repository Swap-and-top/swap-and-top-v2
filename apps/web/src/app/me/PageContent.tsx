'use client';

/**
 * Account hub.
 *
 * The trust line under the name is the confirmed-deal count. There is no badge
 * for who someone is or what they do — see docs/product/trust-and-safety.md for
 * why the student badge was removed.
 *
 * Wireframe artboard: `Me`.
 */

import { useEffect } from 'react';
import {
  confirmationsAwaiting,
  useDealStore,
  useSavedStore,
  getListing,
  statusOf,
  viewerName,
  useListingStatusStore,
  useOfferStore,
  useSessionStore,
} from '@snt/core';
import {
  AppHeader,
  Footer,
  Avatar,
  ConfirmedDealsBadge,
  CountBadge,
  ListGroup,
  ListRow,
  Panel,
  Screen,
  ScreenBody,
  Stack,
  StatStrip,
  SignInGate,
  TitleIcon,
} from '@snt/ui';
import {
  CheckIcon,
  StorefrontIcon,
  InfoIcon,
  ListIcon,
  SaveStarIcon,
  SettingsIcon,
  ShieldCheckIcon,
  SwapIcon,
  TeamIcon,
  CashHandIcon,
  PersonIcon,
  PhoneIcon,
} from '@snt/ui/icons';
import { DevSlowToggle, DevTools } from '@/components/DevTools';
import { BackButton } from '@/components/BackButton';
import { useOnTeam } from '@/lib/staff';
import { useMyListings } from '@/lib/myListings';
import { useStaffHome } from '../staff/sections';
import Loading, { ON_TEAM } from './loading';
import styles from './page.module.css';

/** One empty list, so a guest's stores are the same each time they are read. */
const NO_STORES: never[] = [];

export default function MePage() {
  const { ids } = useSavedStore();
  const { answers, confirmedDeals, deals } = useDealStore();
  // Who is signed in: their name and id, never the sample account's.
  const viewer = useSessionStore((state) => state.viewer);
  const me = viewer?.id;
  const name = viewer ? viewerName(viewer) : '';
  const onTeam = useOnTeam();
  /** The console's first section for them, linked straight to. */
  const staffHome = useStaffHome();
  const phoneVerified = useSessionStore((state) => state.viewer?.phoneVerified ?? false);
  const stores = useSessionStore((state) => state.viewer?.stores ?? NO_STORES);
  const offers = useOfferStore((store) => store.offers);
  /** Offers made, plus those waiting on the user's own listings. */
  const offerTotal = offers.filter(
    (offer) =>
      offer.state !== 'withdrawn' &&
      (offer.fromUserId === me || getListing(offer.listingId)?.ownerId === me),
  ).length;

  /** What the user has posted and still has up, from the API. */
  const changes = useListingStatusStore((state) => state.changes);
  /** Null until they have come. */
  const loadedListings = useMyListings(me);
  const posted = loadedListings ?? [];
  const myListings = posted.filter((listing) => {
    const status = statusOf(listing, changes);
    return status !== 'withdrawn' && status !== 'removed';
  });

  /** Deals still waiting on the user's answer. */
  const toConfirm = confirmationsAwaiting(deals, answers);

  // Remembered in this browser for the skeleton next time (loading.tsx).
  useEffect(() => {
    if (!viewer) return;
    try {
      localStorage.setItem(ON_TEAM, onTeam ? '1' : '0');
    } catch {
      // Storage may be off: the skeleton then waits to know.
    }
  }, [viewer, onTeam]);

  /** Their name, listings and account data (deals, offers, saved, which come
      together) all in: until then the page's skeleton, then all of it at
      once, never zeros and no name first (rule 12; Hillary, 2026-11-06). */
  const dealsLoaded = useDealStore((state) => state.loaded);
  const signedIn = useSessionStore((state) => state.signedIn);
  /** Whether the browser has looked for a sign in yet; until it has, the
      skeleton rather than an empty page. */
  const restored = useSessionStore((state) => state.restored);
  if (!restored || (signedIn && (!viewer || loadedListings === null || !dealsLoaded))) {
    return <Loading />;
  }

  // Everyone who saw how to reach them, on their listings.
  const reveals = myListings.reduce((sum, l) => sum + (l.revealCount || 0), 0);

  return (
    <Screen>
      <div className={styles.page}>
        {signedIn ? (
          <aside className={styles.side}>
            {/* Level with Your activity, as the feed's categories are with
                its search; who they are on one row at its top. */}
            <div className={styles.sideSticky}>
              <section className={styles.sideCard} aria-label="Your profile">
                <div className={styles.sideHead}>
                  <Avatar size={44} initials={initialsOf(name)} />
                  <div className={styles.sideWho}>
                    <div className={styles.sideName}>{name}</div>
                    {viewer?.location ? <div className={styles.sideWhere}>{viewer.location}</div> : null}
                  </div>
                </div>
                <ConfirmedDealsBadge count={confirmedDeals} size="md" long />
                {/* Each figure on its own row, as the feed's categories are:
                    what it counts, then the number on the right, in blue. */}
                <ul className={styles.sideStats}>
                  <li>
                    <ListIcon size={18} aria-hidden />
                    <span className={styles.statLabel}>Listings</span> <strong>{myListings.length}</strong>
                  </li>
                  <li>
                    <PhoneIcon size={18} aria-hidden />
                    <span className={styles.statLabel}>Number reveals</span> <strong>{reveals}</strong>
                  </li>
                  <li>
                    <CashHandIcon size={18} filled={false} aria-hidden />
                    <span className={styles.statLabel}>Deals confirmed</span> <strong>{confirmedDeals}</strong>
                  </li>
                </ul>
              </section>
            </div>
          </aside>
        ) : null}
        {/* From 768px up: who they are, in a card down the left that stays
            in view, as the feed's categories do. Your activity then leads
            the page. */}
      <AppHeader>
        <h1 className={styles.title}>
          <TitleIcon>
            <PersonIcon size={18} />
          </TitleIcon>
          My profile
        </h1>
      </AppHeader>

      <div className={styles.main}>
      <ScreenBody>
        <SignInGate>
          <Stack gap={6}>
            {/* On a phone, who they are leads the page. */}
            <div className={styles.phoneOnly}>
            <Panel padded>
              <div className={styles.head}>
                {/* Their initials, as in the header's account circle. */}
                <Avatar size={52} initials={initialsOf(name)} />
                <div className={styles.headBody}>
                  <div className={styles.name}>{name}</div>
                  {viewer?.location ? <div className={styles.sideWhere}>{viewer.location}</div> : null}
                  <div className={styles.trust}>
                    <ConfirmedDealsBadge count={confirmedDeals} size="md" long />
                  </div>
                </div>
              </div>

              <StatStrip
                className={styles.stats}
                stats={[
                  { value: myListings.length, label: 'listings' },
                  { value: reveals, label: 'number reveals' },
                  {
                    value: confirmedDeals,
                    label: 'deals confirmed',
                    tone: 'trust',
                  },
                ]}
              />
            </Panel>
            </div>

            <h2 className={styles.section}>My activity</h2>
            <ListGroup>
              <ListRow
                href="/me/listings"
                icon={<ListIcon size={19} />}
                label="My listings"
                value={String(myListings.length)}
              />
              <ListRow
                href="/me/deals"
                icon={<CashHandIcon size={19} filled={false} />}
                label="Deals to confirm"
                badge={<CountBadge count={toConfirm} />}
              />
              <ListRow
                href="/me/offers"
                icon={<SwapIcon size={19} />}
                label="Offers"
                value={String(offerTotal)}
              />
              <ListRow
                href="/saved"
                icon={<SaveStarIcon size={19} />}
                label="Saved listings"
                value={String(ids.length)}
              />
              {/* Their stores as one row with the count, opening the list of
                  them; or, without one, the way to open one. */}
              {stores.length ? (
                <ListRow
                  href="/me/stores"
                  icon={<StorefrontIcon size={19} />}
                  label="My stores"
                  value={String(stores.length)}
                />
              ) : (
                <ListRow href="/store/new" icon={<StorefrontIcon size={19} />} label="Open a store" value="Free" />
              )}
            </ListGroup>

            {/* Our own team: the Staff console, showing the sections of
                their departments. */}
            {onTeam ? (
              <>
                <h2 className={styles.section}>Team</h2>
                <ListGroup>
                  <ListRow
                    href={staffHome}
                    icon={<TeamIcon size={19} />}
                    label="Staff console"
                  />
                </ListGroup>
              </>
            ) : null}

            <h2 className={styles.section}>Account</h2>
            <ListGroup>
              <ListRow
                href="/me/settings"
                icon={<ShieldCheckIcon size={19} />}
                label="Verification"
                value={phoneVerified ? undefined : 'Phone not verified'}
                badge={
                  phoneVerified ? (
                    <span className={styles.verified}>
                      <CheckIcon size={11} aria-hidden />
                      Phone verified
                    </span>
                  ) : undefined
                }
              />
              <ListRow
                href="/help"
                icon={<InfoIcon size={19} />}
                label="Safety tips"
              />
              <ListRow
                href="/me/settings"
                icon={<SettingsIcon size={19} />}
                label="Settings"
              />
            </ListGroup>

            {/* While developing: the reference pages and slow mode. */}
            <DevTools headingClassName={styles.section} />

            {/* The way back, small, as on the other pages; slow pages beside
                it while developing. */}
            <BackButton href="/" beside={<DevSlowToggle />}>
              Back to market
            </BackButton>
          </Stack>
        </SignInGate>
      </ScreenBody>
      </div>
      </div>
      <Footer />
    </Screen>
  );
}

/** "Tarisai M." → "TM": at most two letters, as in the header. */
function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part.replace(/[^\p{L}]/gu, '').charAt(0))
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}
