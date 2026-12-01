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
  telHref,
  useChatStore,
  useUnreadCount,
  useDealStore,
  useSessionStore,
  viewerName,
} from '@snt/core';
import {
  BellIcon,
  CloseIcon,
  MessageIcon,
  PhoneIcon,
  BriefcaseIcon,
  PinIcon,
  StorefrontIcon,
} from '../icons';
import { Button, ButtonLink } from '../primitives/Button';
import { CountBadge } from '../primitives/Badge';
import { Avatar } from '../primitives/Placeholder';
import { ConfirmedDealsBadge } from '../primitives/Trust';
import { SocialMark } from './SocialMarks';
import { BurgerLines } from './BurgerLines';
import { GuestMark } from './GuestMark';
import { useStaffHomeHref } from './StaffHome';
import { PrivacyMark, TermsMark, TipsMark } from './HelpMarks';
import styles from './AppMenu.module.css';

/** How long the menu takes to go, so it can slide or fade away first. */
const CLOSE_MS = 260;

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
      const phone = window.matchMedia('(max-width: 767px)').matches;
      if (phone && el.scrollHeight > el.clientHeight + 1) el.setAttribute('data-compact', '');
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
    panel.current?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown, true);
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
  const { confirmedDeals } = useDealStore();
  const chatsUnread = useChatStore((state) => state.unread);
  const notesUnread = useUnreadCount('user');
  const staffHome = useStaffHomeHref();
  /** On our team (the super admin, or in a department): the Staff console
      pill under their name. */
  const onTeam = user?.role === 'super_admin' || (user?.staff ?? []).length > 0;
  /** Their stores, for the pill beside it: My stores opens the list of
      them, to choose one; with none yet, Open a store opens the form. */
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
            <div className={styles.who}>
              <span className={styles.whoAvatar}>
                <Avatar size={56} initials={initialsOf(viewerName(user))} />
              </span>
              <div className={styles.whoText}>
                <span className={styles.name}>{viewerName(user)}</span>
                {/* Pills that save a trip by the profile: My stores, the
                    list of theirs, or Open a store when they have none; then,
                    on our team, the Staff console (its password first). */}
                {!banned ? (
                  <span className={styles.pills}>
                    {/* First: with no store yet, Open a store on the app's
                        gradient, the one to notice. */}
                    <Link
                      href={stores.length ? '/me/stores' : '/store/new'}
                      className={[styles.teamPill, stores.length ? '' : styles.openPill]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={onNavigate}
                    >
                      <StorefrontIcon size={10} />
                      {stores.length ? 'My stores' : 'Open a store'}
                    </Link>
                    {onTeam ? (
                      <Link
                        href={staffHome}
                        className={styles.teamPill}
                        title="Go to the Staff console"
                        onClick={onNavigate}
                      >
                        <BriefcaseIcon size={10} />
                        Staff console
                      </Link>
                    ) : null}
                  </span>
                ) : null}
                <ConfirmedDealsBadge count={confirmedDeals} size="md" long />
              </div>
            </div>
            <div className={styles.pair}>
              {/* A banned account has no profile to see. */}
              {user.standing === 'banned' ? (
                <Button variant="secondary" size="md" disabled>
                  View profile
                </Button>
              ) : (
                <ButtonLink href="/me" variant="secondary" size="md" onClick={onNavigate}>
                  View profile
                </ButtonLink>
              )}
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  // The menu goes first, still showing you; you are signed
                  // out once it has gone, so it never flips to the signed
                  // out view as it fades.
                  onNavigate();
                  window.setTimeout(signOut, CLOSE_MS);
                }}
              >
                Sign out
              </Button>
            </div>
            {/* On a narrow phone (460px and under) Messages and
                Notifications are here, not in the header. */}
            {user.standing === 'banned' ? null : (
              <nav className={styles.phoneRows} aria-label="Messages and notifications">
                <MenuRow
                  href="/messages"
                  icon={<MessageIcon size={20} />}
                  label="Messages"
                  count={chatsUnread}
                  onNavigate={onNavigate}
                  onWhite
                />
                <MenuRow
                  href="/notifications"
                  icon={<BellIcon size={20} />}
                  label="Notifications"
                  count={notesUnread}
                  onNavigate={onNavigate}
                  onWhite
                />
              </nav>
            )}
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

      {/* Green: help and the rules, in yellow. */}
      <nav className={`${styles.band} ${styles.helpBand}`} aria-label="Help">
        <MenuRow href="/help" icon={<TipsMark />} label="Safety tips" onNavigate={onNavigate} />
        <MenuRow href="/terms" icon={<TermsMark />} label="Terms of use" onNavigate={onNavigate} />
        <MenuRow href="/privacy" icon={<PrivacyMark />} label="Privacy policy" onNavigate={onNavigate} />
      </nav>

      {/* Light blue: call us, find us, side by side. */}
      <section className={`${styles.band} ${styles.contactBand}`} aria-label="Contact us">
        <div className={styles.contact}>
          <span className={styles.contactIcon}>
            <PhoneIcon size={18} />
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
            <PinIcon size={18} />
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
        <p className={styles.disclosure}>
          Swap &amp; Top is a product owned and operated by {COMPANY.legalName}.
        </p>
        <p className={styles.copyright}>
          © {year} | {COMPANY.name}
        </p>
      </section>
    </div>
  );
}

/** A link in the green band: the icon and the name, in yellow. `onWhite`:
    the same row in the white band, in the menu's blue, with a count. */
function MenuRow({
  href,
  icon,
  label,
  count,
  onNavigate,
  onWhite = false,
}: {
  href: string;
  icon: ReactNode;
  label: string;
  count?: number;
  onNavigate: () => void;
  onWhite?: boolean;
}) {
  return (
    <Link
      href={href}
      className={[styles.row, onWhite ? styles.rowOnWhite : ''].filter(Boolean).join(' ')}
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
