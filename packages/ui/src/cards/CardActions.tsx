'use client';

import type { ReactNode } from 'react';

/**
 * CardActions — save and share, bottom-right on a feed card, and save,
 * share and report on an opened listing. Each has its word under it, as in
 * the v1 app. On a feed card (`card`) a View link comes first, for users
 * unsure where to tap; the whole card still opens the listing too.
 *
 * These are real buttons, so they cannot live inside the card's link (a
 * `<button>` inside an `<a>` is invalid HTML and the anchor swallows the
 * click). The cards use a stretched link instead, and these sit above it.
 */

import Link from 'next/link';
import { getListing, useViewerId } from '@snt/core';
import { ReportIcon, SaveStarIcon, ShareIcon, ViewPageIcon } from '../icons';
import { shareLink } from '../primitives/shareLink';
import { useWishlist } from './useWishlist';
import styles from './CardActions.module.css';

export function CardActions({
  listingId,
  href,
  title,
  tone = 'owned',
  onReport,
  save = true,
  card = false,
  leading,
  inline = false,
}: {
  listingId: string;
  /** The listing's path, shared as a full URL. */
  href: string;
  /** Shared alongside the link. */
  title: string;
  /**
   * The card's colour, which the icons take when hovered: blue on a sale or
   * a swap, green on a Wanted post.
   */
  tone?: 'owned' | 'wanted';
  /**
   * Adds a report button after share, which calls this. For an opened
   * listing, where there is something to read and so something to object
   * to; not on feed cards.
   */
  onReport?: () => void;
  /** The save star. Never on your own listing, wherever it is shown:
      there is nothing to watch for, and it is under My listings already. */
  save?: boolean;
  /** On a feed card: a View link first. */
  card?: boolean;
  /**
   * Something before the icons, such as the status pill on your own
   * listing, in the room Save and Report leave there (Hillary, 2026-12-10).
   */
  leading?: ReactNode;
  /**
   * The word beside its icon, not under it, the button as tall as the
   * status pill: on your own listing, where Share is the only one
   * (Hillary, 2026-12-10).
   */
  inline?: boolean;
}) {
  const { saved, toggleSaved } = useWishlist(listingId);
  const viewer = useViewerId();
  const mine = viewer !== undefined && getListing(listingId)?.ownerId === viewer;
  const showSave = save && !mine;

  /** The device's own share window, else the link copied (shareLink). */
  function share() {
    void shareLink({ title, url: new URL(href, window.location.origin).toString() });
  }

  return (
    <span
      className={[
        styles.actions,
        tone === 'wanted' ? styles.wanted : styles.owned,
        inline ? styles.inline : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {leading ? <span className={styles.leading}>{leading}</span> : null}
      {card ? (
        <Link href={href} className={styles.button} title="View full details">
          <ViewPageIcon size={18} />
          <span className={styles.word}>View</span>
        </Link>
      ) : null}
      {showSave ? (
        <button
          type="button"
          className={[styles.button, styles.saveButton, saved ? styles.saved : '']
            .filter(Boolean)
            .join(' ')}
          aria-label={saved ? 'Remove from saved' : 'Save'}
          title={saved ? 'Remove from saved' : 'Save listing'}
          aria-pressed={saved}
          onClick={toggleSaved}
        >
          <SaveStarIcon size={18} filled={saved} />
          <span className={styles.word}>{saved ? 'Saved' : 'Save'}</span>
        </button>
      ) : null}
      <button
        type="button"
        className={styles.button}
        aria-label="Share listing"
        title="Share listing"
        onClick={share}
      >
        <ShareIcon size={18} />
        <span className={styles.word}>Share</span>
      </button>
      {onReport ? (
        <button
          type="button"
          className={styles.button}
          aria-label="Report listing"
          onClick={onReport}
        >
          <ReportIcon size={18} weight={1.9} />
          <span className={styles.word}>Report</span>
        </button>
      ) : null}
    </span>
  );
}
