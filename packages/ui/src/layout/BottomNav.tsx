'use client';

/**
 * BottomNav — the phone's bottom bar: the feed's four listing types.
 *
 * All types, Swaps, For sale and Wanted switch the view over the one feed.
 * On a phone they live here, under the thumb, instead of in a tab row above
 * the listings; from tablet up this bar is hidden and the tab row does the
 * job (see Browse).
 *
 * Only on the feed, where one of its items is always lit, handed the current
 * type and switching it in place. Other screens leave it out, so it never
 * shows with nothing selected. (Without `onType` its items link to the feed.)
 * Posting, the account and saved listings are reached from the header.
 */

import Link from 'next/link';
import type { MouseEvent } from 'react';
import { useFeedStore, type TypeFilter } from '@snt/core';
import { BinocularsIcon, GridIcon, SwapIcon, TagIcon } from '../icons';
import styles from './BottomNav.module.css';

interface NavItem {
  type: TypeFilter;
  label: string;
  /** The feed's address for this type. */
  href: string;
}

const ITEMS: NavItem[] = [
  { type: 'all', label: 'All types', href: '/' },
  { type: 'swap', label: 'Swaps', href: '/?type=swap' },
  { type: 'sale', label: 'For sale', href: '/?type=sale' },
  { type: 'request', label: 'Wanted', href: '/?type=wanted' },
];

/**
 * The outline, or on the active item Solar's Bold and a size up, white on
 * the blue pill behind it.
 */
function iconFor(type: TypeFilter, active: boolean) {
  const props = { size: active ? 22 : 20, filled: active };
  switch (type) {
    case 'all':
      return <GridIcon {...props} />;
    case 'swap':
      return <SwapIcon {...props} />;
    case 'sale':
      return <TagIcon {...props} />;
    default:
      return <BinocularsIcon {...props} />;
  }
}

export function BottomNav({
  type,
  onType,
}: {
  /** The listing type on show. Only the feed has one; elsewhere none is lit. */
  type?: TypeFilter;
  /** Switches the type in place. Without it, the items link to the feed. */
  onType?: (type: TypeFilter) => void;
}) {
  // As on the category chips: the blue slides into the tapped item's pill
  // from the side of the item that had it, while that one dissolves. Which
  // way that is has to be known before the type changes, so it is noted on
  // the bar as an item is pressed, for the CSS to read.
  function noteDirection(event: MouseEvent<HTMLElement>) {
    const bar = event.currentTarget;
    const next = (event.target as HTMLElement).closest('button');
    const current = bar.querySelector('button[aria-pressed="true"]');
    if (!next || !current || next === current) return;
    const after =
      current.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING;
    bar.dataset.travel = after ? 'forward' : 'back';
  }

  return (
    <nav
      className={styles.nav}
      // Toasts sit above it (see ToastOffset in the web app).
      data-bottom-bar
      aria-label="Listing type"
      onClickCapture={noteDirection}
    >
      {ITEMS.map((item) => {
        const active = item.type === type;
        const className = [styles.item, active ? styles.itemActive : '']
          .filter(Boolean)
          .join(' ');
        const content = (
          <>
            {/* The pill holds the icon only; the label sits under it. */}
            <span className={styles.pill}>{iconFor(item.type, active)}</span>
            <span>{item.label}</span>
          </>
        );

        return onType ? (
          <button
            key={item.type}
            type="button"
            className={className}
            aria-pressed={active}
            onClick={() => onType(item.type)}
          >
            {content}
          </button>
        ) : (
          <Link
            key={item.type}
            href={item.href}
            className={className}
            // The feed keeps its last type unless told otherwise, and the
            // address for "All types" names none — so say it outright.
            onClick={() => useFeedStore.setState({ type: item.type })}
          >
            {content}
          </Link>
        );
      })}
    </nav>
  );
}
