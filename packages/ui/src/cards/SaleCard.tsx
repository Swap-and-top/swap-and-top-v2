/**
 * SaleCard.
 *
 * One component, two presentations. Pass a `store` and it renders the store
 * variant: a rule, then a store row with the store's mark, name, verified badge
 * and stock count. Leave it off and it renders as a private seller, with a
 * single trust line instead.
 */

import type { ReactNode } from 'react';
import Link from 'next/link';
import { contactAfterOffer } from '@snt/core';
import type { SaleListing, Store, User } from '@snt/core';
import { CARD_CONDITION } from '../format';
import { MegaphoneIcon } from '../icons';
import { Badge } from '../primitives/Badge';
import { PhotoGallery } from '../primitives/PhotoGallery';
import { StoreMark } from '../primitives/Placeholder';
import { Panel } from '../primitives/Surface';
import { ItemName, Meta, Price } from '../primitives/Text';
import { specParts } from '../primitives/SpecGrid';
import {
  OwnOfferCount,
  OwnerOfferCount,
  useOwnOfferCount,
} from '../offers/OwnerOfferCount';
import { ConfirmedDealsBadge, VerifiedStoreBadge } from '../primitives/Trust';
import { CardActions } from './CardActions';
import { SellerIcon } from './SellerIcon';
import { CardBand } from './CardBand';
import styles from './SaleCard.module.css';

export interface SaleCardProps {
  listing: SaleListing;
  /** Present for a store listing. Drives the store row. */
  store?: Store;
  /** Present for a private seller. Drives the trust line. */
  seller?: User;
  /** Fixes the photo height instead of the shared photo ratio. */
  imageHeight?: number;
  /** A strip across the card's top, inside it: where it stands (CardBand). */
  band?: ReactNode;
}

/**
 * What a store's listing says of its stock, for everyone (Hillary,
 * 2026-12-22): never the count itself, which other stores could read and
 * which is often a little out of date, but "In stock", "Only 2 left" once
 * it is down to three, or "Out of stock". Nothing on a listing with no
 * count (one item, posted by a person).
 */
function stockWords(count: number | undefined): string | null {
  if (count === undefined || count === null) return null;
  if (count <= 0) return 'Out of stock';
  if (count <= 3) return `Only ${count} left`;
  return 'In stock';
}

export function SaleCard({
  listing,
  store,
  seller,
  imageHeight,
  band,
}: SaleCardProps) {
  /** Your own listing: how many offers, shown in place of your name. */
  const ownCount = useOwnOfferCount(listing);
  const dropped =
    listing.previousPrice !== undefined &&
    listing.previousPrice > listing.price;
  const specs = specParts(listing.item);
  const condition = listing.item.condition
    ? CARD_CONDITION[listing.item.condition]
    : undefined;
  const href = `/listing/${listing.slug}`;

  return (
    <div className={styles.card}>
      <Panel xl clip>
        {band ? <CardBand>{band}</CardBand> : null}
        <div className={styles.imageWrap}>
          <PhotoGallery
            images={listing.item.images}
            alt={listing.item.name}
            tone={store ? 'store' : 'person'}
            height={imageHeight}
            className={imageHeight ? undefined : styles.photo}
          />
          {/* Paid placement is always labelled, never hidden: the photo's
              top right corner. */}
          {listing.promotion === 'sponsored' ? (
            <Badge tone="brand" onImage>
              <MegaphoneIcon size={12} weight={2.2} />
              Sponsored
            </Badge>
          ) : null}
          {listing.promotion === 'drop' ? (
            <Badge tone="accentSolid" onImage>
              Friday drop
            </Badge>
          ) : null}
        </div>

        <div className={[styles.body, store ? '' : styles.bodyColumns].filter(Boolean).join(' ')}>
          {/* Name and specs on the left; price and condition balance them
              on the right. An item with no specs would leave the left empty
              under its name, so there the condition takes that place. */}
          {/* The link covers the whole card (see .link in the CSS); the photo
              sits above it and opens the photo viewer, and save and share sit
              above it in the bottom row. */}
          <Link href={href} className={[styles.summary, styles.link].join(' ')}>
            <div className={styles.identity}>
              <ItemName side="owned" bold className={styles.name}>
                {listing.item.name}
              </ItemName>
              {specs.length > 0 ? (
                <div className={styles.specs}>{specs.join(' · ')}</div>
              ) : condition ? (
                <div className={styles.specs}>{condition}</div>
              ) : null}
              {/* Where and when, straight under the specs, so the facts
                  about the item sit together (Hillary, 2026-12-10). A
                  store's card has its own row and no place line. */}
              {store ? null : (
                <span className={styles.where}>
                  {/* Only the place gives way, cut short with three dots. */}
                  <span className={styles.place}>{listing.location}</span>
                  <span className={styles.when}>{'\u00a0· '}{listing.postedLabel}</span>
                </span>
              )}
            </div>

            <div className={styles.pricing}>
              <div className={styles.priceLine}>
                {/* A price drop shows the old price struck through, beside
                    the current one. */}
                {dropped ? (
                  <s className={styles.wasPrice}>
                    <span className="snt-visually-hidden">Was </span>
                    {`$${listing.previousPrice}`}
                  </s>
                ) : null}
                <Price amount={listing.price} />
              </div>
              {/* The condition, and "Offers only" when contact waits for an
                  accepted offer: not in the footer, where on a phone it
                  pushed out the place and time. Under each other on a phone,
                  where the column is narrow; one line from tablet up, "Used
                  fair · Offers only" (Hillary, 2026-12-09). */}
              {(condition && specs.length > 0) || contactAfterOffer(listing) ? (
                <span className={styles.conditionLine}>
                  {condition && specs.length > 0 ? <Meta xs>{condition}</Meta> : null}
                  {contactAfterOffer(listing) ? <Meta xs>Offers only</Meta> : null}
                </span>
              ) : null}
            </div>
          </Link>

          {store ? (
            <div className={styles.storeRow}>
              {/* A store has a page of its own, so its picture and its name
                  open it — and say so on hover, by turning blue. A private
                  seller has none; their name is just a name. The picture is
                  a second way to the same place, so only the name is a stop
                  for the keyboard and for screen readers. */}
              <Link
                href={`/store/${store.slug}`}
                className={[styles.storeLink, styles.storeMark].join(' ')}
                tabIndex={-1}
                aria-hidden
              >
                <StoreMark initials={store.initials} logo={store.logo} size={40} />
              </Link>
              <span className={styles.storeIdentity}>
                <Link
                  href={`/store/${store.slug}`}
                  className={[styles.storeLink, styles.storeName].join(' ')}
                >
                  <SellerIcon kind="store" />
                  {store.name}
                </Link>
                {store.verified ? <VerifiedStoreBadge /> : null}
              </span>
              <span className={styles.spacer} />
              {/* Stock count above the save and share icons. */}
              <span className={styles.storeAside}>
                {listing.showStock !== false && stockWords(listing.stockCount) ? (
                  <span className={styles.stock}>{stockWords(listing.stockCount)}</span>
                ) : null}
                <CardActions
                  card
                  listingId={listing.id}
                  href={href}
                  title={listing.title}
                />
              </span>
            </div>
          ) : (
            <div className={styles.sellerLine}>
              {/* The last line, level with View, Save and Share: who is
                  selling it, or on your own, how many offers it has had. */}
              <span className={styles.who}>
                {/* Not your own name on your own listing (Hillary, 2026-12-10). */}
                {ownCount === null && seller ? (
                  <span className={styles.byline}>
                    <span className={styles.sellerName}>
                      <SellerIcon kind="person" />
                      {seller.displayName}
                    </span>
                    <ConfirmedDealsBadge count={seller.confirmedDeals} />
                  </span>
                ) : null}
                {ownCount !== null ? <OwnOfferCount count={ownCount} /> : null}
              </span>
              <span className={styles.spacer} />
              <CardActions
                card
                listingId={listing.id}
                href={href}
                title={listing.title}
              />
            </div>
          )}

          {/* A store's own listing keeps the store's name, so its count of
              offers has a line of its own under it. */}
          {store ? (
            <OwnerOfferCount listing={listing} className={styles.ownerOffers} />
          ) : null}
        </div>
      </Panel>
    </div>
  );
}
