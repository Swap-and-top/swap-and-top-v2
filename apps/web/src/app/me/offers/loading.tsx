'use client';

/**
 * Loading: My offers. The heading is the page's own; then the offers, one
 * under another, in bones.
 */

import {
  AppHeader,
  OfferCardSkeleton,
  Screen,
  ScreenBody,
  SignInGate,
  TitleIcon,
} from '@snt/ui';
import { CashHandIcon } from '@snt/ui/icons';
import { ProfileShell } from '@/components/ProfileSide';
import styles from './page.module.css';

export default function Loading() {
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
            <div className={styles.list} aria-busy aria-label="Loading offers">
              {[1, 2, 3].map((i) => (
                <OfferCardSkeleton key={i} messageLines={1} withListing />
              ))}
            </div>
          </SignInGate>
        </ScreenBody>
      </ProfileShell>
    </Screen>
  );
}
