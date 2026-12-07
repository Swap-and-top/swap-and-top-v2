/**
 * Loading: My stores, its own, so the Me page's skeleton does not show
 * while it comes. The title and the button never change; the rows wait in
 * bones.
 */

import { BackButton } from '@/components/BackButton';
import { AppHeader, Bone, Screen, ScreenBody, Stack, TitleIcon } from '@snt/ui';
import styles from './page.module.css';
import { StorefrontIcon } from '@snt/ui/icons';
import { ProfileShell } from '@/components/ProfileSide';

export default function Loading() {
  return (
    <Screen>
      <ProfileShell>
      <AppHeader>
        <div className={styles.headRow}>
          <h1 className={styles.title}>
            <TitleIcon>
              <StorefrontIcon size={18} />
            </TitleIcon>
            My stores
          </h1>
          <Bone shape="pill" width={124} height={32} />
        </div>
      </AppHeader>
      <ScreenBody>
        <Stack gap={6}>
          {/* A card for each store, as tall as the real ones. */}
          <div className={styles.storeList}>
            {[0, 1].map((n) => (
              <div key={n} className={styles.storeCard}>
                <Bone width={40} height={40} />
                <span className={styles.storeText}>
                  <Bone width="50%" height={14} />
                  <Bone width="35%" height={12} />
                </span>
                <Bone shape="pill" width={76} height={24} />
              </div>
            ))}
          </div>
          <BackButton href="/me">Back to my profile</BackButton>
        </Stack>
      </ScreenBody>
    </ProfileShell>
    </Screen>
  );
}
