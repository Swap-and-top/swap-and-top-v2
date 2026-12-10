'use client';

/**
 * On your own listing's card: how many offers it has had, as "Offers on
 * this listing" and the number in a round, worded and set as the heading
 * over the offers when the listing is opened.
 * Nothing for anyone else, or for a listing that does not take offers.
 */

import type { ReactNode } from 'react';
import {
  offersOn,
  takesOffers,
  useOfferStore,
  useViewerId,
  type Listing,
} from '@snt/core';
import styles from './Offers.module.css';

/** Whether the count shows on this card: your own, taking offers. */
function useShowsCount(listing: Listing): boolean {
  const viewer = useViewerId();
  return Boolean(viewer) && listing.ownerId === viewer && takesOffers(listing);
}

/** How many offers your own listing has had; null on anyone else's, or on
    a listing that does not take offers. */
export function useOwnOfferCount(listing: Listing): number | null {
  const offers = useOfferStore((store) => store.offers);
  const shows = useShowsCount(listing);
  return shows ? offersOn(offers, listing.id).length : null;
}

/**
 * "2 offers" on your own card, where your name would be: you know it is
 * yours (Hillary, 2026-12-10). "No offers yet" in blue while there are
 * none; once there is one, in green, so a listing with offers waiting
 * stands out. Above the card's link, so the card
 * still opens around it.
 */
export function OwnOfferCount({ count }: { count: number }) {
  return (
    <span className={[styles.ownCount, count > 0 ? styles.ownCountSome : ''].filter(Boolean).join(' ')}>
      {count === 0 ? 'No offers yet' : `${count} ${count === 1 ? 'offer' : 'offers'}`}
    </span>
  );
}

/**
 * The count, as the card's last line, with whatever is passed (the save and
 * share icons) at its right, in the card's bottom corner.
 */
export function OwnerOfferCount({
  listing,
  className,
  children,
}: {
  listing: Listing;
  className?: string;
  children?: ReactNode;
}) {
  const offers = useOfferStore((store) => store.offers);
  if (!useShowsCount(listing)) return null;
  const count = offersOn(offers, listing.id).length;
  return (
    <div className={[styles.ownerRow, className ?? ''].filter(Boolean).join(' ')}>
      <OwnOfferCount count={count} />
      {children}
    </div>
  );
}
