'use client';

/**
 * ProfileSide: the user's own pages as a side menu from 768px up, as the
 * feed has its categories (SideMenu's card and rows): who they are at the
 * top in place of a heading (just their name and area; what they can
 * change is on My profile itself),
 * then My listings, Deals to confirm, Offers, Saved listings and My stores
 * (and the Staff console for our team), each with its count, the page they
 * are on filled in the blue; under a line, the quieter Account rows. On a
 * phone it is not shown: My profile is the list of these instead.
 *
 * ProfileShell puts it beside a page: the page's title and body move right
 * of it, as the feed's search and listings do.
 */

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import {
  confirmationsAwaiting,
  getListing,
  statusOf,
  useDealStore,
  useListingStatusStore,
  useOfferStore,
  useSavedStore,
  useSessionStore,
  viewerName,
} from '@snt/core';
import { Avatar, Bone } from '@snt/ui';
import {
  DealIcon,
  InfoIcon,
  ListingsIcon,
  PersonIcon,
  SaveStarIcon,
  StorefrontIcon,
  SwapIcon,
  TeamIcon,
} from '@snt/ui/icons';
import { useMyListings } from '@/lib/myListings';
import { useOnTeam } from '@/lib/staff';
import { useStaffHome } from '@/app/staff/sections';
import menu from './SideMenu.module.css';
import styles from './ProfileSide.module.css';

/** One empty list, so a guest's stores are the same each time they are read. */
const NO_STORES: never[] = [];

/** The page with the profile menu down its left from 768px up. */
export function ProfileShell({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={[styles.page, className ?? ''].filter(Boolean).join(' ')}>
      <ProfileSide />
      {children}
    </div>
  );
}

function ProfileSide() {
  const path = usePathname();
  const viewer = useSessionStore((state) => state.viewer);
  const signedIn = useSessionStore((state) => state.signedIn);
  const restored = useSessionStore((state) => state.restored);
  const me = viewer?.id;
  const stores = useSessionStore((state) => state.viewer?.stores ?? NO_STORES);
  const onTeam = useOnTeam();
  const staffHome = useStaffHome();

  const { ids } = useSavedStore();
  const { answers, deals } = useDealStore();
  const offers = useOfferStore((store) => store.offers);
  const changes = useListingStatusStore((state) => state.changes);
  const loaded = useMyListings(me);

  const live = (loaded ?? []).filter((listing) => {
    const status = statusOf(listing, changes);
    return status !== 'withdrawn' && status !== 'removed';
  }).length;
  const offerTotal = offers.filter(
    (offer) =>
      offer.state !== 'withdrawn' &&
      (offer.fromUserId === me || getListing(offer.listingId)?.ownerId === me),
  ).length;
  const toConfirm = confirmationsAwaiting(deals, answers);

  // Signed out, the page asks them to sign in; there is nothing to list.
  // Until the browser knows, the card, with bones for who they are.
  if (restored && !signedIn) return null;

  const name = viewer ? viewerName(viewer) : '';
  // The page you are on: its icon solid and a size up, as on the feed's
  // tabs, centred where the smaller one sits so its label does not move.
  const look = (href: string) =>
    path === href
      ? { size: 20, filled: true, style: { margin: '0 -1px' } }
      : { size: 18, filled: false };
  const rows: { href: string; label: string; icon: ReactNode; count?: number }[] = [
    { href: '/me', label: 'My profile', icon: <PersonIcon {...look('/me')} /> },
    { href: '/me/listings', label: 'My listings', icon: <ListingsIcon {...look('/me/listings')} />, count: live },
    {
      href: '/me/deals',
      // Short, to keep to one line beside its count; the page has both
      // those to confirm and those answered.
      label: 'Deals',
      icon: <DealIcon {...look('/me/deals')} />,
      count: toConfirm,
    },
    { href: '/me/offers', label: 'Offers', icon: <SwapIcon {...look('/me/offers')} />, count: offerTotal },
    { href: '/saved', label: 'Saved listings', icon: <SaveStarIcon {...look('/saved')} />, count: ids.length },
    stores.length
      ? { href: '/me/stores', label: 'My stores', icon: <StorefrontIcon {...look('/me/stores')} />, count: stores.length }
      : { href: '/store/new', label: 'Open a store', icon: <StorefrontIcon {...look('/store/new')} /> },
    ...(onTeam ? [{ href: staffHome, label: 'Staff console', icon: <TeamIcon {...look(staffHome)} /> }] : []),
  ];
  const account = [
    // Their details, email, password and phone are on My profile itself.
    { href: '/help', label: 'Safety tips', icon: <InfoIcon size={18} /> },
  ];

  return (
    <aside className={menu.side}>
      <nav className={menu.card} aria-label="My profile">
        {viewer ? (
          <div className={styles.who}>
            <Avatar size={36} initials={initialsOf(name)} />
            <span className={styles.whoText}>
              <span className={styles.name}>{name}</span>
              {viewer.location ? <span className={styles.where}>{viewer.location}</span> : null}
            </span>
          </div>
        ) : (
          <span className={styles.who}>
            <Bone shape="circle" width={36} height={36} />
            <span className={styles.whoText}>
              <Bone width={80} height={14} />
              <Bone width={60} height={11} />
            </span>
          </span>
        )}
        <ul className={menu.list}>
          {rows.map((row) => (
            <li key={row.label}>
              <Link
                href={row.href}
                className={[menu.item, styles.row, path === row.href ? menu.active : '']
                  .filter(Boolean)
                  .join(' ')}
                aria-current={path === row.href ? 'page' : undefined}
              >
                {row.icon}
                {row.label}
                {/* A count once it is more than none, as the categories'. */}
                {row.count ? <span className={menu.count}>{row.count}</span> : null}
              </Link>
            </li>
          ))}
        </ul>
        <ul className={[menu.list, styles.account].join(' ')}>
          {account.map((row) => (
            <li key={row.label}>
              <Link href={row.href} className={[menu.item, styles.row, styles.quiet].join(' ')}>
                {row.icon}
                {row.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}

/** "Tarisai M." → "TM": at most two letters, as in the header. */
function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part.replace(/[^\p{L}]/gu, '').charAt(0))
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}
