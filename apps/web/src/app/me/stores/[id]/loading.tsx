/**
 * Loading: a store's own page, its own, so My stores' skeleton does not
 * show while it comes. The same parts as the page: the store's card with
 * its small buttons, the listings' heading and its listings.
 */

import { AppHeader, Bone, Screen, ScreenBody, Stack, SwapCardSkeleton, TitleIcon, WantedCardSkeleton } from '@snt/ui';
import { StorefrontIcon } from '@snt/ui/icons';
import listStyles from '../../listings/page.module.css';
import styles from '../page.module.css';

export default function Loading() {
  return (
    <Screen>
      <AppHeader>
        {/* The heading: its icon on its square, and a bone for the name. */}
        <div className={styles.titleBone}>
          <TitleIcon>
            <StorefrontIcon size={18} />
          </TitleIcon>
          <Bone width={160} height={20} />
        </div>
      </AppHeader>
      <ScreenBody>
        <Stack gap={6}>
          {/* The store's card: its mark, name and link, and the small
              buttons; then the listings' heading. */}
          <section className={styles.storeHead}>
            <div className={styles.storeHeadRow}>
              <Bone shape="block" width={56} height={56} />
              <div className={styles.storeText}>
                <Bone width={160} height={16} />
                <Bone width={120} height={13} />
              </div>
            </div>
            <div className={styles.storeButtons}>
              <Bone shape="pill" width={112} height={32} />
              <Bone shape="pill" width={128} height={32} />
              <Bone shape="pill" width={72} height={32} />
            </div>
            <div className={styles.passPanel}>
              <div className={styles.passText}>
                <Bone width={140} height={16} />
                <Bone width={200} height={13} />
              </div>
              <Bone shape="pill" width={150} height={36} />
            </div>
          </section>
          <div className={styles.listHead}>
            <Bone width={140} height={16} />
            <Bone shape="pill" width={150} height={32} />
          </div>
          <div className={listStyles.list}>
            <WantedCardSkeleton />
            <SwapCardSkeleton />
          </div>
        </Stack>
      </ScreenBody>
    </Screen>
  );
}
