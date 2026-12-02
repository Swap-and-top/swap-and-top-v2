'use client';

/**
 * What a store sells: a chip for each category, as many as apply. Chosen
 * when opening a store and changed in Edit store details; the store's page
 * shows these as its tabs (Storefront).
 */

import { useId } from 'react';
import { CATEGORY_LABELS, type Category } from '@snt/core';
import { Chip, ChipWrap } from '@snt/ui';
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
        <span className={styles.hint}>Choose all that apply. They become the tabs on your store page.</span>
      </span>
      <ChipWrap label="What you sell">
        {ALL.map((category) => {
          const on = value.includes(category);
          return (
            <Chip
              key={category}
              selected={on}
              onClick={() => onChange(on ? value.filter((each) => each !== category) : [...value, category])}
            >
              {CATEGORY_LABELS[category]}
            </Chip>
          );
        })}
      </ChipWrap>
      {error ? (
        <span className={styles.missing} data-missing="">
          {error}
        </span>
      ) : null}
    </div>
  );
}
