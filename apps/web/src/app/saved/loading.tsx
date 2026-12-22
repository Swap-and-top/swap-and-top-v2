'use client';

/**
 * Loading: Saved. The heading is the page's own; the tabs, which carry
 * counts, as bars; then listing cards in bones, as the page shows them.
 * Signed out, the page shows the sign in prompt instead, and so does this.
 */

import {
  AppHeader,
  SaleCardSkeleton,
  Screen,
  ScreenBody,
  ScreenTitle,
  SignInGate,
  SwapCardSkeleton,
  TabsSkeleton,
} from '@snt/ui';
import { SaveStarIcon } from '@snt/ui/icons';
import { ProfileShell } from '@/components/ProfileSide';
import styles from './page.module.css';

export default function Loading() {
  return (
    <Screen>
      <ProfileShell>
      <AppHeader>
        <ScreenTitle icon={<SaveStarIcon size={18} />}>Saved listings</ScreenTitle>
        <TabsSkeleton widths={[40, 76, 54]} />
      </AppHeader>

      <ScreenBody>
        <SignInGate>
          <div className={styles.list}>
            <SaleCardSkeleton />
            <SwapCardSkeleton />
          </div>
        </SignInGate>
      </ScreenBody>

    </ProfileShell>
    </Screen>
  );
}
