/**
 * Screen and its parts.
 *
 * Every marketplace page is built from these: a Screen wrapper, a header, a
 * ScreenBody, and optionally a sticky ScreenFooter and a BottomNav.
 */

import type { ReactNode } from 'react';
import styles from './Screen.module.css';

export function Screen({
  children,
  surface = false,
}: {
  children: ReactNode;
  /** White background, for a screen that is one continuous surface. */
  surface?: boolean;
}) {
  return (
    <div
      className={[styles.screen, surface ? styles.screenSurface : '']
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </div>
  );
}

export function ScreenBody({
  children,
  flush = false,
  top = true,
}: {
  children: ReactNode;
  /** Removes the horizontal gutter, for content that bleeds to the edge. */
  flush?: boolean;
  /** Adds top padding. Turn it off when a band sits directly above. */
  top?: boolean;
}) {
  return (
    <div
      className={[
        styles.body,
        flush ? styles.bodyFlush : '',
        top ? styles.bodyTop : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className={styles.column}>{children}</div>
    </div>
  );
}

/**
 * A listing's actions — make an offer, show number — set in the page, right
 * under the listing they belong to, rather than pinned to the bottom of the
 * screen. The first action takes the spare width; a caption sits under them.
 */
export function ListingActions({
  children,
  caption,
  stack = false,
  rows = false,
}: {
  children: ReactNode;
  caption?: ReactNode;
  /** One action above the other at every width: the first, the main one,
      on top (Make an offer, with the seller's contact under it). */
  rows?: boolean;
  /**
   * On a phone, one action above the other, each the full width — for two
   * worded buttons that are too long to share a line there.
   */
  stack?: boolean;
}) {
  return (
    <div
      className={[styles.listingActions, stack ? styles.listingActionsStack : '', rows ? styles.listingActionsRows : '']
        .filter(Boolean)
        .join(' ')}
    >
      <div className={styles.footerActions}>{children}</div>
      {caption ? <div className={styles.footerCaption}>{caption}</div> : null}
    </div>
  );
}

/** Sticky action bar. Primary action first, then an icon-only secondary. */
export function ScreenFooter({
  children,
  caption,
}: {
  children: ReactNode;
  /** Safety or disclosure line, shown directly under the action. */
  caption?: ReactNode;
}) {
  return (
    <div className={styles.footer} data-bottom-bar>
      <div className={styles.column}>
        <div className={styles.footerActions}>{children}</div>
        {caption ? <div className={styles.footerCaption}>{caption}</div> : null}
      </div>
    </div>
  );
}

/** A white band under a header, holding a title or filters. */
export function Band({
  children,
  tight = false,
}: {
  children: ReactNode;
  /** No bottom padding, for a band that sits directly above tabs. */
  tight?: boolean;
}) {
  return (
    <div className={[styles.band, tight ? styles.bandTight : ''].filter(Boolean).join(' ')}>
      <div className={styles.column}>{children}</div>
    </div>
  );
}

/**
 * Empty state. Never leave a blank screen: say what happened and offer the way
 * out — the nearest match with one filter relaxed, or posting a request.
 */
export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  /** A small icon over the title, on a pale blue disc. */
  icon?: ReactNode;
  title: string;
  body?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className={styles.empty}>
      {icon ? (
        <span className={styles.emptyIcon} aria-hidden>
          {icon}
        </span>
      ) : null}
      <div className={styles.emptyTitle}>{title}</div>
      {body ? <p className={styles.emptyBody}>{body}</p> : null}
      {action ? <div className={styles.emptyAction}>{action}</div> : null}
    </div>
  );
}
