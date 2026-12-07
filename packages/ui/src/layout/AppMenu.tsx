'use client';

/**
 * AppMenu — everything that is not browsing, from the account circle at the
 * top right of the header: your profile, help and the rules,
 * and how to reach Swap & Top. Signed out, a way to sign in heads it instead.
 *
 * On a laptop it drops down under the circle; on a phone it slides in from
 * the right, the full height of the screen, over a dimmed page, as the
 * header's three lines turn into its cross. A tap outside, the cross,
 * Escape, or opening a link closes it.
 */

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  COMPANY,
  confirmationsAwaiting,
  telHref,
  useDealStore,
  useSessionStore,
  viewerName,
} from '@snt/core';
import { CashHandIcon, CloseIcon, ListIcon, SaveStarIcon, SwapIcon } from '../icons';
import { ButtonLink } from '../primitives/Button';
import { CountBadge } from '../primitives/Badge';
import { Avatar } from '../primitives/Placeholder';
import { SocialMark } from './SocialMarks';
import { BurgerLines } from './BurgerLines';
import { GuestMark } from './GuestMark';
import { useStaffHomeHref } from './StaffHome';
import {
  CallMark,
  FindMark,
  PrivacyMark,
  StoresMark,
  TermsMark,
  TipsMark,
} from './HelpMarks';
import styles from './AppMenu.module.css';

/** How long the menu takes to go, so it can slide or fade away first. */
const CLOSE_MS = 260;

/** On a phone, the room above and below each band's contents: at least
    this, and more with a taller screen, up to the most. */
const ROOM_MIN = 14;
const ROOM_MAX = 40;

export function AppMenu({
  anchor,
  onClose,
}: {
  /** The account circle it drops from, on a laptop. */
  anchor: HTMLElement | null;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const panel = useRef<HTMLDivElement>(null);
  const [closing, setClosing] = useState(false);
  const [place, setPlace] = useState<{ top: number; right: number } | null>(null);
  /** Where the header's button is: on a phone the cross is drawn there. */
  const [button, setButton] = useState<DOMRect | null>(null);
  /** The phone's lines, crossed once the menu is in, uncrossed as it goes. */
  const [crossed, setCrossed] = useState(false);
  const opened = useRef(pathname);
  /** The menu's own scroll bar, when it is taller than the room: where its
      blue bar sits and how long it is. */
  const [bar, setBar] = useState<{ top: number; height: number } | null>(null);

  function close() {
    if (closing) return;
    setClosing(true);
    setCrossed(false);
    window.setTimeout(onClose, CLOSE_MS);
  }

  // Under the circle, right edges level, on a laptop; measured again as the
  // window is resized, so the menu moves with the circle it came from.
  // Measured before the menu is first drawn, so it never shows for a
  // moment in its default place, further right, and then jumps.
  useLayoutEffect(() => {
    if (!anchor) return;
    const measure = () => {
      const at = anchor.getBoundingClientRect();
      // The page's width, not the window's: the window's counts the scroll
      // bar too, which would leave the menu that much left of the circle.
      setPlace({ top: at.bottom + 10, right: Math.max(12, document.documentElement.clientWidth - at.right) });
      setButton(at);
    };
    measure();
    window.addEventListener('resize', measure);
    // The page's own width too, which follows the window at once.
    const watcher = new ResizeObserver(measure);
    watcher.observe(document.documentElement);
    // Drawn as three lines first, then crossed, so the change is seen.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setCrossed(true));
    });
    return () => {
      window.removeEventListener('resize', measure);
      watcher.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [anchor]);

  // On a phone, whether the whole menu fits the screen as it is: if it
  // would have to scroll (a short screen, the browser's own bars, a long
  // name, the staff pill), it takes its tighter spacing instead. Measured
  // before it is drawn, and again as the window changes size: a listener,
  // not loading.
  useLayoutEffect(() => {
    const el = panel.current;
    if (!el) return;
    const fit = () => {
      el.removeAttribute('data-compact');
      el.style.removeProperty('--menu-room');
      const phone = window.matchMedia('(max-width: 767px)').matches;
      const content = el.querySelector<HTMLElement>(`.${styles.content}`);
      if (!phone || !content) return;
      // The menu's own height at the least room round each band's
      // contents, and at 10px more, so we know how many places that room
      // is used (Hillary, 2026-12-04).
      // Its own height, not stretched to the screen nor squeezed into it.
      content.style.minHeight = '0';
      content.style.flexShrink = '0';
      el.style.setProperty('--menu-room', `${ROOM_MIN}px`);
      const least = content.offsetHeight;
      el.style.setProperty('--menu-room', `${ROOM_MIN + 10}px`);
      const places = (content.offsetHeight - least) / 10;
      content.style.minHeight = '';
      content.style.flexShrink = '';
      const spare = el.clientHeight - least;
      if (spare < 0) {
        // Not even then: the tighter spacing (`data-compact`).
        el.style.removeProperty('--menu-room');
        el.setAttribute('data-compact', '');
        return;
      }
      // Most of the spare height goes to that room, so a taller phone feels
      // roomier all through; the rest is left to the bands' share (above
      // the profile, and the footer).
      const room = places > 0 ? ROOM_MIN + (spare * 0.8) / places : ROOM_MIN;
      el.style.setProperty('--menu-room', `${Math.min(ROOM_MAX, room).toFixed(1)}px`);
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  // When the menu is taller than the screen leaves room for, a thin blue
  // bar in from its right edge, as the dropdowns' (the browser's own is
  // hidden: its lane showed the panel's blue beside the white and green
  // bands). Followed as it scrolls or changes size: a listener, not loading.
  useLayoutEffect(() => {
    const el = panel.current;
    if (!el) return;
    /** Clear of the rounded corners, top and bottom. */
    const inset = 22;
    const follow = () => {
      const room = el.clientHeight;
      const whole = el.scrollHeight;
      if (whole <= room + 1) {
        setBar(null);
        return;
      }
      const track = room - inset * 2;
      const height = Math.max(32, (track * room) / whole);
      const top = el.scrollTop + inset + ((track - height) * el.scrollTop) / (whole - room);
      setBar({ top, height });
    };
    follow();
    el.addEventListener('scroll', follow, { passive: true });
    const watcher = new ResizeObserver(follow);
    watcher.observe(el);
    return () => {
      el.removeEventListener('scroll', follow);
      watcher.disconnect();
    };
  }, []);

  // Closes on a move to another page, Escape, or a tap outside.
  useEffect(() => {
    if (pathname !== opened.current) onClose();
  }, [pathname, onClose]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (panel.current?.contains(target) || anchor?.contains(target)) return;
      if ((target as Element).closest?.('[data-menu-toggle]')) return;
      close();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown, true);
    // On a phone the page behind stays still while the menu is open.
    const phone = window.matchMedia('(max-width: 767px)').matches;
    const before = document.body.style.overflow;
    if (phone) document.body.style.overflow = 'hidden';
    // On a laptop, scrolling the page closes the dropdown, as a click
    // outside it does, so it never floats on its own once the header has
    // gone (Hillary, 2026-12-07). Scrolling inside the menu is the menu's
    // own and leaves it open. Once is enough.
    const onScroll = () => {
      window.removeEventListener('scroll', onScroll);
      close();
    };
    if (!phone) window.addEventListener('scroll', onScroll, { passive: true });
    panel.current?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('scroll', onScroll);
      document.body.style.overflow = before;
    };
    // `close` reads the latest state itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchor]);

  return createPortal(
    <>
      <div
        className={[styles.backdrop, closing ? styles.backdropClosing : '']
          .filter(Boolean)
          .join(' ')}
        aria-hidden
      />
      <div
        ref={panel}
        role="dialog"
        aria-label="Menu"
        tabIndex={-1}
        className={[styles.panel, closing ? styles.panelClosing : '']
          .filter(Boolean)
          .join(' ')}
        style={
          place
            ? ({
                '--menu-top': `${place.top}px`,
                '--menu-right': `${place.right}px`,
                '--toggle-bottom': button ? `${button.bottom}px` : undefined,
              } as React.CSSProperties)
            : undefined
        }
      >
        <button
          type="button"
          className={styles.close}
          aria-label="Close the menu"
          onClick={close}
        >
          <CloseIcon size={18} />
        </button>
        <MenuContent onNavigate={close} />
        {bar ? <span className={styles.scrollBar} style={{ top: bar.top, height: bar.height }} aria-hidden /> : null}
      </div>
      {/* On a phone: the header button's three lines, drawn over the menu in
          the same place, crossing to close it. */}
      {button ? (
        <button
          type="button"
          data-menu-toggle
          className={[styles.toggle, crossed ? styles.toggleCrossed : '']
            .filter(Boolean)
            .join(' ')}
          style={{
            top: button.top,
            left: button.left,
            width: button.width,
            height: button.height,
          }}
          aria-label="Close the menu"
          onClick={close}
        >
          <BurgerLines cross={crossed} />
        </button>
      ) : null}
    </>,
    document.body,
  );
}

function MenuContent({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname();
  const signedIn = useSessionStore((state) => state.signedIn);
  const signOut = useSessionStore((state) => state.signOut);
  const user = useSessionStore((state) => state.viewer);
  const staffHome = useStaffHomeHref();
  /** Deals waiting for them to say whether they happened: a count on Deals. */
  const toConfirm = useDealStore((state) => confirmationsAwaiting(state.deals, state.answers));
  /** On our team (the super admin, or in a department): a Staff console
      pill beside Sign out. */
  const onTeam = user?.role === 'super_admin' || (user?.staff ?? []).length > 0;
  /** Their stores: Go to My stores opens the list of them, to choose one;
      with none yet, Open a store opens the form. */
  const stores = user?.stores ?? [];
  const banned = user?.standing === 'banned';
  const next = pathname && pathname !== '/signin' ? pathname : '/';
  const year = new Date().getFullYear();

  return (
    <div className={styles.content}>
      {/* White: who you are, or a way in. */}
      <section
        className={[styles.profileBand, signedIn && user ? '' : styles.guest]
          .filter(Boolean)
          .join(' ')}
      >
        {signedIn && user ? (
          <>
            {/* The picture with View profile under it, the name with Sign
                out under it (Hillary's design, 2026-12-04). */}
            <div className={styles.who}>
              {/* The picture and View profile are one link to the
                  profile, and answer the pointer together. A banned
                  account has no profile to see. */}
              {banned ? (
                <div className={styles.whoSide}>
                  <span className={styles.whoAvatar}>
                    <Avatar size={56} initials={initialsOf(viewerName(user))} />
                  </span>
                </div>
              ) : (
                <Link href="/me" className={`${styles.whoSide} ${styles.profileLink}`} onClick={onNavigate}>
                  <span className={styles.whoAvatar}>
                    <Avatar size={56} initials={initialsOf(viewerName(user))} />
                  </span>
                  <span className={styles.plainAction}>View profile</span>
                </Link>
              )}
              <div className={styles.whoText}>
                <span className={styles.name}>{viewerName(user)}</span>
                {/* Sign out, and for our team a small Staff console pill
                    beside it (Hillary, 2026-12-07), in place of a row. */}
                <div className={styles.whoActions}>
                  <button
                    type="button"
                    className={styles.plainAction}
                    onClick={() => {
                      // The menu goes first, still showing you; you are signed
                      // out once it has gone, so it never flips to the signed
                      // out view as it fades.
                      onNavigate();
                      window.setTimeout(signOut, CLOSE_MS);
                    }}
                  >
                    Sign out
                  </button>
                  {onTeam && !banned ? (
                    <Link href={staffHome} className={styles.staffPill} onClick={onNavigate}>
                      Staff console
                    </Link>
                  ) : null}
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* The signed out mark and the welcome: side by side from tablet
                up, as a signed in picture and name are; on a phone, the mark
                large and centred above the welcome. */}
            <div className={styles.guestWho}>
              <span className={styles.guestMark}>
                <GuestMark size={80} strokeWidth={4} />
              </span>
              <div className={styles.guestText}>
                <p className={styles.name}>Welcome to Swap &amp; Top</p>
                <p className={styles.welcomeNote}>
                  Sign in to post, save listings, and send and receive offers.
                </p>
              </div>
            </div>
            <ButtonLink
              href={`/signin?next=${encodeURIComponent(next)}`}
              size="md"
              block
              className={styles.signInButton}
              onClick={onNavigate}
            >
              Sign in
            </ButtonLink>
          </>
        )}
      </section>

      {/* Green, in yellow: signed in, their own pages, one tap from anywhere
          (Hillary, 2026-12-07): My listings, Deals (with those to confirm),
          Offers and Saved listings, then their stores (or Open a store, with
          none yet). The help pages are
          then a small line at the foot. Signed out, help and the rules. */}
      {signedIn && user ? (
        banned ? null : (
          <nav className={`${styles.band} ${styles.helpBand}`} aria-label="My pages">
            <MenuRow href="/me/listings" icon={<ListIcon size={18} />} label="My listings" onNavigate={onNavigate} />
            <MenuRow
              href="/me/deals"
              icon={<CashHandIcon size={18} filled={false} />}
              label="Deals"
              count={toConfirm}
              onNavigate={onNavigate}
            />
            <MenuRow href="/me/offers" icon={<SwapIcon size={18} />} label="Offers" onNavigate={onNavigate} />
            <MenuRow href="/saved" icon={<SaveStarIcon size={18} />} label="Saved listings" onNavigate={onNavigate} />
            <MenuRow
              href={stores.length ? '/me/stores' : '/store/new'}
              icon={<StoresMark />}
              label={stores.length ? 'Go to My stores' : 'Open a store'}
              onNavigate={onNavigate}
            />
          </nav>
        )
      ) : (
        <nav className={`${styles.band} ${styles.helpBand}`} aria-label="Help">
          <MenuRow href="/help" icon={<TipsMark />} label="Safety tips" onNavigate={onNavigate} />
          <MenuRow href="/terms" icon={<TermsMark />} label="Terms of use" onNavigate={onNavigate} />
          <MenuRow href="/privacy" icon={<PrivacyMark />} label="Privacy policy" onNavigate={onNavigate} />
        </nav>
      )}

      {/* Light blue: call us, find us, side by side. */}
      <section className={`${styles.band} ${styles.contactBand}`} aria-label="Contact us">
        <div className={styles.contact}>
          <span className={styles.contactIcon}>
            <CallMark />
          </span>
          <div className={styles.contactLines}>
            {COMPANY.phones.map((phone) => (
              <a key={phone} href={telHref(phone)} className={styles.contactLink}>
                {phone}
              </a>
            ))}
          </div>
        </div>
        <div className={styles.contact}>
          <span className={styles.contactIcon}>
            <FindMark />
          </span>
          <div className={styles.contactLines}>
            {COMPANY.address.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </div>
        </div>
      </section>

      {/* Deep blue: feedback, socials, the company. */}
      <section className={`${styles.band} ${styles.socialBand}`} aria-label="Feedback and social">
        {/* Feedback is sent from its own page; where they were goes with it,
            so our team can see how they got on. */}
        <div className={styles.feedback}>
          <p>Got ideas to improve Swap &amp; Top?</p>
          <Link
            href={`/feedback?from=${encodeURIComponent(pathname || '/')}`}
            className={styles.feedbackButton}
            onClick={onNavigate}
          >
            Send feedback
          </Link>
        </div>
        <div className={styles.socialsWrap}>
          <p>Find us on social</p>
          <div className={styles.socials}>
            {COMPANY.socials.map(({ name, href }) => (
              <a
                key={name}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={name}
                className={styles.social}
              >
                <SocialMark name={name} />
              </a>
            ))}
          </div>
        </div>
        {/* The fine print together at the foot: the help pages (signed
            in), who owns the platform, and the copyright. */}
        <div className={styles.fine}>
          {signedIn && user ? (
            <nav className={styles.helpLine} aria-label="Help">
              <Link href="/help" onClick={onNavigate}>
                Safety tips
              </Link>
              <Link href="/terms" onClick={onNavigate}>
                Terms of use
              </Link>
              <Link href="/privacy" onClick={onNavigate}>
                Privacy policy
              </Link>
            </nav>
          ) : null}
          <p className={styles.disclosure}>
            Swap &amp; Top is a platform owned and operated by {COMPANY.legalName}.
          </p>
          <p className={styles.copyright}>
            © {year} | {COMPANY.name}
          </p>
        </div>
      </section>
    </div>
  );
}

/** A link in the green band: the icon on a faint white tile and the name,
    in white, with a count when there is one. */
function MenuRow({
  href,
  icon,
  label,
  count,
  onNavigate,
}: {
  href: string;
  icon: ReactNode;
  label: string;
  count?: number;
  onNavigate: () => void;
}) {
  return (
    <Link
      href={href}
      className={styles.row}
      onClick={onNavigate}
    >
      <span className={styles.rowIcon}>{icon}</span>
      <span className={styles.rowLabel}>{label}</span>
      {count ? <CountBadge count={count} /> : null}
    </Link>
  );
}

/** "Hillary Malinga" → "HM"; "Tarisai M." → "TM". At most two letters. */
function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part.replace(/[^\p{L}]/gu, '').charAt(0))
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}
