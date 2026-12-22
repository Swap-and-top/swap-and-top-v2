'use client';

/**
 * What a store sells: a tick box for each category, as many as apply,
 * so it reads as more than one (Hillary, 2026-12-22). Chosen
 * when opening a store and changed in Edit store details; the store's page
 * shows these as its tabs (Storefront).
 */

import { useId } from 'react';
import { CATEGORY_LABELS, type Category } from '@snt/core';
import { TickTile } from '@snt/ui';
import styles from './StoreCategories.module.css';

const ALL = Object.keys(CATEGORY_LABELS) as Category[];

export function StoreCategories({
  value,
  onChange,
  error,
  id,
}: {
  value: Category[];
  onChange: (next: Category[]) => void;
  /** Said in red under the chips, when none is chosen and it is needed. */
  error?: string;
  /** To jump here from a link (the store page's profile pills). */
  id?: string;
}) {
  const label = useId();
  return (
    <div id={id} className={styles.field}>
      {/* The heading, and under it what the chips are for, read before
          choosing. */}
      <span className={styles.heading}>
        <span id={label} className={styles.label}>
          What you sell
        </span>
        <span className={styles.hint}>Each one becomes a tab on your store</span>
      </span>
      <div className={styles.ticks} role="group" aria-labelledby={label}>
        {ALL.map((category) => {
          const on = value.includes(category);
          return (
            <TickTile
              key={category}
              checked={on}
              label={CATEGORY_LABELS[category]}
              onChange={(next) =>
                onChange(next ? [...value, category] : value.filter((each) => each !== category))
              }
            />
          );
        })}
      </div>
      {error ? (
        <span className={styles.missing} data-missing="">
          {error}
        </span>
      ) : null}
    </div>
  );
}
