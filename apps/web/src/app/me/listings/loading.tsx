'use client';

/**
 * Loading: My listings. The heading is the page's own; the tabs, which carry
 * counts, as bars; then listing cards in bones, as the feed's.
 */

import {
  AppHeader,
  Screen,
  ScreenBody,
  SignInGate,
  SwapCardSkeleton,
  TabsSkeleton,
  WantedCardSkeleton,
  TitleIcon,
} from '@snt/ui';
import styles from './page.module.css';
import { ListingsIcon } from '@snt/ui/icons';
import { ProfileShell } from '@/components/ProfileSide';

export default function Loading() {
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
        <TabsSkeleton fill widths={[40, 64, 70, 64]} />
      </AppHeader>

      <ScreenBody>
        <SignInGate>
          <div className={styles.list}>
            <WantedCardSkeleton />
            <SwapCardSkeleton />
          </div>
        </SignInGate>
      </ScreenBody>

    </ProfileShell>
    </Screen>
  );
}
