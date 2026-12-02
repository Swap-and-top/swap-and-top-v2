'use client';

/**
 * Loading: the feed. Only the logo shows in the header, and the search bar,
 * category chips, type tabs and categories menu are bones with no words or
 * icons, since none of them can be used until the page is in. Under them, cards in bones of the
 * type the address names; a mix for All. No bottom bar on a phone either:
 * it comes with the page, once its buttons work.
 */

import { useSearchParams } from 'next/navigation';
import { parseFeedFilterParams } from '@/components/feedFilterParams';
import { AppHeader, Screen, ScreenBody } from '@snt/ui';
import { CategoryBones, ChipBones, PlaceholderCards, SearchBarBone, TabBones } from './FeedBones';
import styles from './page.module.css';

export default function Loading() {
  // The type the address names, on a reload and on the way in from
  // another page alike: its placeholder cards from the start.
  const type = parseFeedFilterParams(Object.fromEntries(useSearchParams())).type ?? 'all';

  return (
    <Screen>
      <div className={styles.page}>
        <CategoryBones />
        <div className={styles.stickyHeader}>
          {/* The logo alone above: nothing to tap until the page is in. */}
          <AppHeader bare>
            <SearchBarBone />
            <ChipBones />
            <TabBones />
          </AppHeader>
        </div>

        <ScreenBody>
          {/* Faded in after a moment, so a quick load goes straight to the
              listings with no flash of placeholders. */}
          <div className={`${styles.feed} ${styles.feedWaiting}`} aria-busy aria-label="Loading listings">
            <PlaceholderCards type={type} />
          </div>
        </ScreenBody>
      </div>

    </Screen>
  );
}
