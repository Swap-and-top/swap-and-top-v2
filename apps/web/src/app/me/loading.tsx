'use client';

/**
 * Loading: the account page. Its sections and rows never change, so they are
 * the page's own (their numbers come with the page); only the profile card,
 * with the name and the three numbers, waits in bones. The page shows it
 * too until its name, listings and account data have all come, and while
 * the browser looks for a sign in (no gate here: the page has it, and moves
 * a guest on).
 */

import {
  AppHeader,
  Footer,
  Bone,
  ListGroup,
  ListRow,
  Panel,
  Screen,
  ScreenBody,
  Stack,
  StatStripSkeleton,
  TitleIcon,
} from '@snt/ui';
import {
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
import { useSyncExternalStore } from 'react';
import { useSessionStore } from '@snt/core';
import { DevSlowToggle, DevTools } from '@/components/DevTools';
import { BackButton } from '@/components/BackButton';
import { useOnTeam } from '@/lib/staff';
import styles from './page.module.css';

/** Where this browser keeps whether they were on our team last time, so
    the skeleton has the team's row before the app knows who they are. */
export const ON_TEAM = 'snt-me-on-team';

function useRememberedOnTeam(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return localStorage.getItem(ON_TEAM) === '1';
      } catch {
        return false;
      }
    },
    () => false,
  );
}

export default function Loading() {
  const known = useSessionStore((state) => state.viewer !== null);
  const teamNow = useOnTeam();
  const remembered = useRememberedOnTeam();
  const onTeam = known ? teamNow : remembered;
  return (
    <Screen>
      <div className={styles.page}>
        {/* The profile card down the left from 768px up, as the page has it. */}
        <aside className={styles.side}>
          <div className={styles.sideSticky}>
            <div className={styles.sideCard}>
              <div className={styles.sideHead}>
                <Bone shape="circle" width={44} height={44} />
                <div className={styles.sideWho}>
                  <Bone width={90} height={18} />
                  <Bone width={70} height={12} />
                </div>
              </div>
              <Bone width={150} height={18} />
              <ul className={styles.sideStats} aria-hidden>
                <li>
                  <ListIcon size={18} aria-hidden />
                  <span className={styles.statLabel}>Listings</span> <Bone shape="pill" width={20} height={20} />
                </li>
                <li>
                  <PhoneIcon size={18} aria-hidden />
                  <span className={styles.statLabel}>Number reveals</span> <Bone shape="pill" width={20} height={20} />
                </li>
                <li>
                  <CashHandIcon size={18} filled={false} aria-hidden />
                  <span className={styles.statLabel}>Deals confirmed</span> <Bone shape="pill" width={20} height={20} />
                </li>
              </ul>
            </div>
          </div>
        </aside>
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
        <Stack gap={6}>
          <div className={styles.phoneOnly}>
          <Panel padded>
            <div className={styles.head}>
              <Bone shape="circle" width={52} height={52} />
              <div className={styles.headBody}>
                <Bone width={130} height={22} />
                <Bone width={150} height={18} style={{ marginTop: 6 }} />
              </div>
            </div>
            <StatStripSkeleton
              className={styles.stats}
              labels={['listings', 'number reveals', 'deals confirmed']}
            />
          </Panel>
          </div>

          <h2 className={styles.section}>My activity</h2>
          <ListGroup>
            <ListRow href="/me/listings" icon={<ListIcon size={19} />} label="My listings" />
            <ListRow href="/me/deals" icon={<CashHandIcon size={19} filled={false} />} label="Deals to confirm" />
            <ListRow href="/me/offers" icon={<SwapIcon size={19} />} label="Offers" />
            <ListRow href="/saved" icon={<SaveStarIcon size={19} />} label="Saved listings" />
            <ListRow href="/me/stores" icon={<StorefrontIcon size={19} />} label="My stores" />
          </ListGroup>

          {/* Our own team's row, for them, as the page has it. */}
          {onTeam ? (
            <>
              <h2 className={styles.section}>Team</h2>
              <ListGroup>
                <ListRow href="/me" icon={<TeamIcon size={19} />} label="Staff console" />
              </ListGroup>
            </>
          ) : null}

          <h2 className={styles.section}>Account</h2>
          <ListGroup>
            <ListRow href="/me" icon={<ShieldCheckIcon size={19} />} label="Verification" />
            <ListRow href="/me" icon={<InfoIcon size={19} />} label="Safety tips" />
            <ListRow href="/me" icon={<SettingsIcon size={19} />} label="Settings" />
          </ListGroup>

          <DevTools headingClassName={styles.section} />

          <BackButton href="/" beside={<DevSlowToggle />}>
            Back to market
          </BackButton>
        </Stack>
      </ScreenBody>
      </div>
      </div>
      <Footer />
    </Screen>
  );
}
