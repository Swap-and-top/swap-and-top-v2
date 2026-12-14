'use client';

/**
 * The two lists of offers: those received on one of your listings, and those
 * you have made.
 *
 * Received offers are a list the owner reviews when they choose — the same
 * three facts on every card, so five offers can be weighed side by side —
 * not a stream of messages. That is the point of an offer over a phone call.
 */

import {
  offersMadeBy,
  offersOn,
  useListingStatus,
  useOfferStore,
  useViewerId,
  type OfferableListing,
} from '@snt/core';
import { OfferCard, OfferCardSkeleton } from './OfferCard';
import styles from './Offers.module.css';

/** The offer count a listing arrived with. */
const countOf = (listing: OfferableListing) =>
  listing.type === 'swap'
    ? listing.offerCount
    : listing.type === 'request'
      ? listing.responseCount
      : (listing.offerCount ?? 0);

/** Offers on one listing, for its owner. Renders nothing for anyone else. */
export function OffersReceived({ listing }: { listing: OfferableListing }) {
  const offers = useOfferStore((store) => store.offers);
  const viewer = useViewerId();
  const status = useListingStatus(listing);
  const loaded = useOfferStore((store) => store.loaded);
  if (!viewer || listing.ownerId !== viewer) return null;
  // Until they come, as many offer cards in bones as the listing says it
  // has (up to three), so nothing moves when they arrive; none expected,
  // straight to "No offers yet" (Hillary, 2026-12-14).
  const expected = loaded ? 0 : countOf(listing);
  if (!loaded && expected > 0) {
    return (
      <section className={[styles.list, styles.listUnder].join(' ')} aria-busy aria-label="Loading offers">
        <h2 className={styles.receivedTitle}>
          Offers on this listing: {expected}
        </h2>
        <div className={styles.rail}>
          {Array.from({ length: Math.min(expected, 3) }).map((_, i) => (
            <OfferCardSkeleton key={i} messageLines={2} />
          ))}
        </div>
      </section>
    );
  }

  const received = offersOn(offers, listing.id);
  // Sold, swapped or found with none: nothing more will come, so no empty
  // box under it (Hillary, 2026-12-10).
  if (status === 'sold' && received.length === 0) return null;

  return (
    <section id="offers" className={[styles.list, styles.listUnder].join(' ')}>
      {received.length > 0 ? (
        <>
          {/* In the blue of what is yours, with how many as a plain number
              (Hillary, 2026-12-10). */}
          <h2 className={styles.receivedTitle}>
            Offers on this listing: {received.length}
          </h2>
          <div className={styles.rail}>
            {received.map((offer) => (
              <OfferCard key={offer.id} offer={offer} view="received" />
            ))}
          </div>
        </>
      ) : (
        // None yet: only this line, centred, no heading with a 0 over
        // nothing (Hillary, 2026-12-14).
        <p className={styles.noneWaiting}>
          No offers yet. They will appear here as they come in.
        </p>
      )}
    </section>
  );
}

/** Every offer the current user has made, newest first. */
export function OffersMade() {
  const offers = useOfferStore((store) => store.offers);
  const viewer = useViewerId();
  const made = viewer ? offersMadeBy(offers, viewer) : [];

  if (made.length === 0) {
    return (
      <p className={styles.none}>
        You have not made any offers. Find something you have under Wanted or
        Swaps, and tap “Make an offer”.
      </p>
    );
  }

  return (
    <div className={styles.list}>
      {made.map((offer) => (
        <OfferCard key={offer.id} offer={offer} view="made" />
      ))}
    </div>
  );
}
