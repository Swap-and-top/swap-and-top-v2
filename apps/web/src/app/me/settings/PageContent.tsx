'use client';

/**
 * Settings, on a phone: what they can change about their account
 * (AccountPanels). From 768px up the same panels are on My profile.
 */

import { BackButton } from '@/components/BackButton';
import { AppHeader, Screen, ScreenBody, SignInGate, Stack, TitleIcon } from '@snt/ui';
import { SettingsIcon } from '@snt/ui/icons';
import { AccountPanels } from '@/components/AccountPanels';
import styles from './page.module.css';

export default function SettingsPage() {
  return (
    <Screen>
      <AppHeader />
      <ScreenBody>
        {/* Their own number and email never show in recordings (components/Clarity). */}
        <div data-clarity-mask="true" style={{ display: 'contents' }}>
          <SignInGate>
            <Stack gap={6}>
              <h1 className={styles.title}>
                <TitleIcon>
                  <SettingsIcon size={18} />
                </TitleIcon>
                Settings
              </h1>
              <AccountPanels />
              <BackButton href="/me">Back to my profile</BackButton>
            </Stack>
          </SignInGate>
        </div>
      </ScreenBody>
    </Screen>
  );
}
