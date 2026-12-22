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
  ListingsIcon,
  SaveStarIcon,
  SettingsIcon,
  ShieldCheckIcon,
  CashHandIcon,
  TeamIcon,
  DealIcon,
  PersonIcon,
} from '@snt/ui/icons';
import { useSyncExternalStore } from 'react';
import { useSessionStore } from '@snt/core';
import { DevSlowToggle, DevTools } from '@/components/DevTools';
import { BackButton } from '@/components/BackButton';
import { AccountPanelsSkeleton } from '@/components/AccountPanels';
import { useOnTeam } from '@/lib/staff';
import styles from './page.module.css';
import { ProfileShell } from '@/components/ProfileSide';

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

const LABELS = ['listings', 'number reveals', 'deals confirmed'];

export default function Loading() {
  const known = useSessionStore((state) => state.viewer !== null);
  const teamNow = useOnTeam();
  const remembered = useRememberedOnTeam();
  const onTeam = known ? teamNow : remembered;
  return (
    <Screen>
      <ProfileShell className={styles.page}>
      <AppHeader>
        <h1 className={styles.title}>
          <TitleIcon>
            <PersonIcon size={18} />
          </TitleIcon>
          My profile
        </h1>
      </AppHeader>

      <ScreenBody>
        <Stack gap={6}>
          <Panel padded>
            <div className={styles.head}>
              <Bone shape="circle" width={52} height={52} />
              <div className={styles.headBody}>
                <Bone width={130} height={22} />
                <Bone width={150} height={18} style={{ marginTop: 6 }} />
              </div>
            </div>
            <StatStripSkeleton split className={styles.stats} labels={LABELS} />
          </Panel>

          <div className={styles.account}>
            <AccountPanelsSkeleton />
          </div>

          <h2 className={`${styles.section} ${styles.phoneOnly}`}>My activity</h2>
          <ListGroup className={styles.phoneOnly}>
            <ListRow href="/me/listings" icon={<ListingsIcon size={19} filled={false} />} label="My listings" />
            <ListRow href="/me/deals" icon={<DealIcon size={19} />} label="Deals to confirm" />
            <ListRow href="/me/offers" icon={<CashHandIcon size={19} filled={false} />} label="My offers" />
            <ListRow href="/saved" icon={<SaveStarIcon size={19} />} label="Saved listings" />
            <ListRow href="/me/stores" icon={<StorefrontIcon size={19} />} label="My stores" />
          </ListGroup>

          {/* Our own team's row, for them, as the page has it. */}
          {onTeam ? (
            <>
              <h2 className={`${styles.section} ${styles.phoneOnly}`}>Team</h2>
              <ListGroup className={styles.phoneOnly}>
                <ListRow href="/me" icon={<TeamIcon size={19} />} label="Staff console" />
              </ListGroup>
            </>
          ) : null}

          <h2 className={`${styles.section} ${styles.phoneOnly}`}>Account</h2>
          <ListGroup className={styles.phoneOnly}>
            <ListRow href="/me" icon={<ShieldCheckIcon size={19} />} label="Verification" />
            <ListRow href="/me" icon={<InfoIcon size={19} />} label="Safety tips" />
            <ListRow href="/me" icon={<SettingsIcon size={19} />} label="Settings" />
          </ListGroup>

          <DevTools headingClassName={styles.section} />

          <div className={styles.phoneOnly}>
            <BackButton href="/" beside={<DevSlowToggle />}>
              Back to market
            </BackButton>
          </div>
          <div className={`${styles.laptopOnly} ${styles.devSlow}`}>
            <DevSlowToggle />
          </div>
        </Stack>
      </ScreenBody>
      </ProfileShell>
      <Footer />
    </Screen>
  );
}
