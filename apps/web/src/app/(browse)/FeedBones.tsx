/**
 * The feed's controls and cards while they cannot be used yet (its loading
 * page, and the moment the browser reads a type or category from the
 * address): the category chips, the type tabs and the categories menu as
 * bones, with no words, so nothing looks tappable before it is; and the
 * placeholder cards of the type the address names.
 */

import type { TypeFilter } from '@snt/core';
import { Bone, SaleCardSkeleton, SwapCardSkeleton, WantedCardSkeleton } from '@snt/ui';
import { SideMenuSkeleton } from '@/components/SideMenu';
import searchStyles from '@/components/SearchEntry.module.css';
import styles from './page.module.css';

/** The search bar, empty: its own shape and size, with no icon or words. */
export function SearchBarBone() {
  return <div className={`${searchStyles.bar} ${searchStyles.underHeader} ${styles.searchBone}`} aria-hidden />;
}

/** The category chips on a phone. */
export function ChipBones({ className }: { className?: string }) {
  return (
    <div className={[styles.chipBones, className ?? ''].filter(Boolean).join(' ')} aria-hidden>
      {[40, 64, 68, 72, 68, 52, 88, 52].map((width, i) => (
        <Bone key={i} shape="pill" width={width} height={30} />
      ))}
    </div>
  );
}

/** The type tabs, from tablet up: the white bar and four tabs, each a
    small square for its icon and a line as long as its name, none chosen. */
export function TabBones({ className }: { className?: string }) {
  return (
    <div className={[styles.tabBones, className ?? ''].filter(Boolean).join(' ')} aria-hidden>
      {[62, 42, 56, 48].map((width, i) => (
        <span key={i} className={styles.tabBone}>
          <Bone width={16} height={16} className={styles.tabIconBone} />
          <Bone width={width} height={12} />
        </span>
      ))}
    </div>
  );
}

/** The categories down the left, from 768px up. */
export function CategoryBones({ className }: { className?: string }) {
  return <SideMenuSkeleton rows={8} className={className} />;
}

const SETS = {
  all: [SaleCardSkeleton, SwapCardSkeleton, SaleCardSkeleton, WantedCardSkeleton],
  sale: [SaleCardSkeleton, SaleCardSkeleton, SaleCardSkeleton, SaleCardSkeleton],
  swap: [SwapCardSkeleton, SwapCardSkeleton, SwapCardSkeleton, SwapCardSkeleton],
  request: [WantedCardSkeleton, WantedCardSkeleton, WantedCardSkeleton, WantedCardSkeleton],
} as const;

/** The address's word for each type, as <html data-feed-type> carries it. */
const WORD = { all: 'all', sale: 'sale', swap: 'swap', request: 'wanted' } as const;

/** Four placeholder cards of `type`, the one the address names. */
export function PlaceholderCards({ type }: { type: TypeFilter }) {
  return (
    <>
      {(Object.keys(SETS) as TypeFilter[]).map((kind) => (
        <div
          key={kind}
          className={styles.placeholderSet}
          data-for={WORD[kind]}
          data-chosen={kind === type ? '' : undefined}
        >
          {SETS[kind].map((Card, i) => (
            <Card key={i} />
          ))}
        </div>
      ))}
    </>
  );
}
