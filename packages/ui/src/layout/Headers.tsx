/**
 * AppHeader, ScreenHeader and StepHeader.
 *
 * All three sit on the brand gradient with the swept bottom-right corner.
 *
 * `AppHeader` is the branded one on the top-level screens: logo, the yellow
 * "New listing" call to action and the account circle, with room underneath
 * for whatever the screen needs in the header — search, category chips, type
 * tabs, a title. `ScreenHeader` is the back-button one on a detail screen.
 * `StepHeader` adds a progress bar for the posting flow.
 *
 * Children render inside `data-surface="brand"`. Chips, tabs and titles read
 * that attribute and switch to their white-on-gradient styles, so a page just
 * drops its normal controls in and they look right.
 */

import Link from 'next/link';
import type { ReactNode } from 'react';
import { ChevronLeftIcon, CloseIcon, PlusIcon } from '../icons';
import { AutoHideHeader } from './AutoHideHeader';
import { HeaderSearchSlot } from './HeaderSearch';
import { HomeLink } from './HomeLink';
import { CompactLogo, Logo } from './Logo';
import { AccountButton } from './AccountButton';
import { MessagesButton } from './MessagesButton';
import { NotificationBell } from './NotificationBell';
import { PostButton } from './PostButton';
import styles from './Headers.module.css';

/** The top-level header: logo, post, account — and the screen's own controls. */
export function AppHeader({
  children,
  postHref = '/post',
  bare = false,
  search,
}: {
  /**
   * The search for the bar from 768px up, in place of the app's own (see
   * HeaderSearch): the results page's, showing the search on screen.
   */
  search?: ReactNode;
  /**
   * While a page loads and nothing can be used yet: the logo alone, not a
   * link, with no chats, bell, post button or account circle.
   */
  bare?: boolean;
  /**
   * Search, chips, tabs or a title. They sit on white under the gradient,
   * which holds only the logo row, so every screen's header looks the same.
   */
  children?: ReactNode;
  postHref?: string;
}) {
  return (
    <>
      {/* On a phone this bar goes up with the page as it scrolls down and
          comes back down with it as soon as it scrolls up. */}
      <AutoHideHeader className={styles.app}>
        <div className={styles.inner}>
          <div className={styles.appTop}>
            {bare ? (
              <span className={styles.logo} aria-label="Swap & Top">
                <CompactLogo height={36} className={styles.logoCompact} />
                <Logo height={36} className={styles.logoArt} />
              </span>
            ) : (
            <HomeLink className={styles.logo} aria-label="Swap & Top home">
              {/* The stacked, compact logo below 580px wide; the full one
                  from 580px up. Only one is shown at a time. */}
              <CompactLogo height={36} className={styles.logoCompact} />
              <Logo height={36} className={styles.logoArt} />
            </HomeLink>
            )}
            {/* The search from 768px up, lined up over the listings; while
                the page loads, an empty pill in its place. */}
            {bare ? (
              <div className={[styles.search, styles.searchWaiting].join(' ')} aria-hidden>
                <div className={styles.searchBone} />
              </div>
            ) : (
              <HeaderSearchSlot search={search} />
            )}
            {bare ? null : (
            <>
            {/* Their chats, signed in: unread chats counted. */}
            <MessagesButton href="/messages" />
            {/* Their notifications, signed in: a bell with its count. */}
            <NotificationBell audience="user" href="/notifications" />
            {/* Asks a guest to sign in first; see PostButton. Next to the
                menu, the chats and the bell before it. */}
            {/* A small plus before the words, so it reads as adding one
                (Hillary, 2026-12-07). */}
            <PostButton href={postHref} className={styles.postButton}>
              {/* The plus's box cut to the plus itself (its round ends
                  included), so no empty edge sits round it. */}
              <PlusIcon size={10} viewBox="3.765 3.765 16.47 16.47" aria-hidden />
              {/* "Listing" alone on a phone under 400px, to keep the row
                  roomy; "New listing" from 400px up. */}
              <span className={styles.postLong}>New listing</span>
              <span className={styles.postShort}>Listing</span>
            </PostButton>
            {/* The account circle, opening the app's menu. */}
            <AccountButton />
            </>
            )}
          </div>
        </div>
      </AutoHideHeader>

      {children ? (
        <div className={styles.appBelow} data-app-below>
          <div className={[styles.inner, styles.appBody].join(' ')}>
            {children}
          </div>
        </div>
      ) : null}
    </>
  );
}

/** Back, an optional title, and optional trailing actions. */
export function ScreenHeader({
  backHref,
  title,
  accentTitle = false,
  centreTitle = false,
  actions,
  closeInstead = false,
  children,
}: {
  backHref: string;
  title?: string;
  /** Renders the title heavier, e.g. "Swap & Top" on a swap detail. */
  accentTitle?: boolean;
  /** Centres the title and balances the back button with a spacer. */
  centreTitle?: boolean;
  actions?: ReactNode;
  /** A close cross rather than a back chevron, for a flow that is dismissed. */
  closeInstead?: boolean;
  /** Anything that belongs under the title row, e.g. a progress bar. */
  children?: ReactNode;
}) {
  return (
    <header className={styles.screen} data-surface="brand">
      <div className={styles.inner}>
        <div className={styles.screenRow}>
          <Link
            href={backHref}
            aria-label={closeInstead ? 'Close' : 'Back'}
            className={styles.iconButton}
          >
            {closeInstead ? <CloseIcon size={21} /> : <ChevronLeftIcon size={22} />}
          </Link>

          <span
            className={[
              styles.title,
              accentTitle ? styles.titleAccent : '',
              centreTitle ? styles.titleCentre : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {title}
          </span>

          {actions ?? (centreTitle ? <span className={styles.spacer} /> : null)}
        </div>
        {children}
      </div>
    </header>
  );
}

/** Icon button for a header's trailing actions. */
export function HeaderIconButton({
  label,
  onClick,
  href,
  children,
}: {
  label: string;
  onClick?: () => void;
  href?: string;
  children: ReactNode;
}) {
  if (href) {
    return (
      <Link href={href} aria-label={label} className={styles.iconButton}>
        {children}
      </Link>
    );
  }
  return (
    <button
      type="button"
      aria-label={label}
      className={styles.iconButton}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** The posting flow's header: close, "Step N of 3", and a progress bar. */
export function StepHeader({
  step,
  total = 3,
  backHref,
  closeInstead = false,
}: {
  step: number;
  total?: number;
  backHref: string;
  closeInstead?: boolean;
}) {
  const percent = Math.round((step / total) * 100);

  return (
    <ScreenHeader
      backHref={backHref}
      title={`Step ${step} of ${total}`}
      centreTitle
      closeInstead={closeInstead}
    >
      <div
        className={styles.progressTrack}
        role="progressbar"
        aria-valuenow={step}
        aria-valuemin={1}
        aria-valuemax={total}
        aria-label={`Step ${step} of ${total}`}
      >
        <div className={styles.progressFill} style={{ width: `${percent}%` }} />
      </div>
    </ScreenHeader>
  );
}
