/**
 * SwapCard — the signature card.
 *
 * Two tiles side by side. On the left, in brand blue, what they have — with
 * the cash they add on top. On the right, in brand green, what they are
 * looking for. The two colours are the swap: a stranger reads "this for that,
 * plus cash" in one glance, even from a screenshot in WhatsApp.
 */

import type { ReactNode } from 'react';
import Link from 'next/link';
import { contactAfterOffer } from '@snt/core';
import type { CashDirection, Item, SwapListing, User } from '@snt/core';
import { CARD_CONDITION, swapTerms } from '../format';
import { CategoryIcon, MegaphoneIcon } from '../icons';
import { Badge } from '../primitives/Badge';
import { PhotoGallery } from '../primitives/PhotoGallery';
import { specParts } from '../primitives/SpecGrid';
import { Panel } from '../primitives/Surface';
import {
  OwnOfferCount,
  useOwnOfferCount,
} from '../offers/OwnerOfferCount';
import { ConfirmedDealsBadge } from '../primitives/Trust';
import { CardActions } from './CardActions';
import { SellerIcon } from './SellerIcon';
import { CardBand } from './CardBand';
import styles from './SwapCard.module.css';

export function SwapCard({
  listing,
  seller,
  tileHeight,
  band,
}: {
  listing: SwapListing;
  seller?: User;
  /** Overrides the photo height inside each tile. */
  tileHeight?: number;
  /** A strip across the card's top, inside it: where it stands (CardBand). */
  band?: ReactNode;
}) {
  /** Your own listing: how many offers, shown in place of your name. */
  const ownCount = useOwnOfferCount(listing);
  const href = `/listing/${listing.slug}`;

  return (
    <div className={styles.card}>
      <Panel xl>
        {band ? <CardBand>{band}</CardBand> : null}
        {/* The link covers the whole card (see .link in the CSS). The photos
            sit above it and open the photo viewer; save and share sit above
            it too. It is empty, so its name is the listing's title. */}
        <Link href={href} className={styles.link} aria-label={listing.title} />

        <SwapTiles
          has={listing.has}
          wants={listing.wants}
          cashAmount={listing.cashAmount}
          cashDirection={listing.cashDirection}
          cashUpTo={listing.cashUpTo}
          tileHeight={tileHeight}
          sponsored={listing.promotion === 'sponsored'}
          offersOnly={contactAfterOffer(listing)}
        />

        <div className={styles.footer}>
          {/* Who, then where and when: on a phone two lines, so the time
              always shows; from tablet up, one line (Hillary, 2026-12-09). */}
          <span className={[styles.who, ownCount !== null ? styles.whoOwn : ''].join(' ')}>
                        {/* Not your own name on your own listing (Hillary, 2026-12-10). */}
            {ownCount === null && seller ? (
              <span className={styles.byline}>
                <span className={styles.name}>
                  <SellerIcon kind="person" />
                  {seller.displayName}
                </span>
                <ConfirmedDealsBadge count={seller.confirmedDeals} />
              </span>
            ) : null}
            <span className={styles.where}>
              {/* Only the place gives way, cut short with three dots. */}
              <span className={styles.place}>{listing.location}</span>
              <span className={styles.when}>{'\u00a0· '}{listing.postedLabel}</span>
            </span>
            {/* Your own: how many offers, under where and when. */}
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
      </Panel>
    </div>
  );
}

/** What a tile needs to know about one side of the swap. */
export type SwapSide = Pick<Item, 'name' | 'category' | 'specs'> &
  Partial<Pick<Item, 'images' | 'condition'>>;

/**
 * The two tiles on their own — for the swap detail screen and the posting
 * flow's preview. Pass `flush` to drop the card padding around them.
 */
export function SwapTiles({
  has,
  wants,
  cashAmount,
  cashDirection = 'i-add',
  cashUpTo = false,
  tileHeight,
  flush = false,
  sponsored = false,
  offersOnly = false,
}: {
  has: SwapSide;
  wants: SwapSide;
  /** The cash on top. */
  cashAmount?: number;
  /** Which side the cash comes with — see `swapTerms`. */
  cashDirection?: CashDirection;
  /** The cash is a ceiling: "up to +$600". */
  cashUpTo?: boolean;
  tileHeight?: number;
  flush?: boolean;
  /** Paid placement: "Sponsored" in the card's top right corner, on the
      Looking for tile, as on a sale's photo. */
  sponsored?: boolean;
  /** Contact only after an accepted offer: "Offers only" after the Has
      tile's condition, not in the footer, where on a phone it pushed out
      the place and time (Hillary, 2026-12-09). */
  offersOnly?: boolean;
}) {
  // A ceiling reads "+ up to $600", the "+ up to" small. A set amount is
  // "+$600".
  const cash = cashAmount
    ? cashUpTo
      ? `$${cashAmount}`
      : `+$${cashAmount}`
    : undefined;
  const { cashSide } = swapTerms(cashDirection, cashAmount);

  return (
    <div
      className={[styles.tiles, flush ? styles.tilesFlush : '']
        .filter(Boolean)
        .join(' ')}
    >
      <SwapTile
        tone="has"
        label="Has"
        item={has}
        cash={cashSide === 'has' ? cash : undefined}
        cashUpTo={cashUpTo}
        imageHeight={tileHeight}
        offersOnly={offersOnly}
      />
      <SwapTile
        tone="wants"
        label="Looking for"
        item={wants}
        cash={cashSide === 'wants' ? cash : undefined}
        imageHeight={tileHeight}
        sponsored={sponsored}
      />
    </div>
  );
}

function SwapTile({
  tone,
  label,
  item,
  cash,
  cashUpTo = false,
  imageHeight,
  sponsored = false,
  offersOnly = false,
}: {
  tone: 'has' | 'wants';
  label: string;
  item: SwapSide;
  cash?: string;
  /** The cash is a ceiling: shown as "up to $600". */
  cashUpTo?: boolean;
  imageHeight?: number;
  sponsored?: boolean;
  offersOnly?: boolean;
}) {
  const specs = specParts(item);
  const condition = item.condition ? CARD_CONDITION[item.condition] : undefined;

  return (
    <div className={[styles.tile, styles[tone]].join(' ')}>
      {/* Paid placement is always labelled, never hidden: in the card's
          top right corner, as on a sale's photo. */}
      {sponsored ? (
        <Badge tone="brand" onImage>
          <MegaphoneIcon size={12} weight={2.2} />
          Sponsored
        </Badge>
      ) : null}
      {/* What they have is photographed. What they want may have one photo,
          if they added one; without it, its slot is grey with the
          category's icon in green. */}
      {tone === 'has' || (item.images?.length ?? 0) > 0 ? (
        <PhotoGallery
          images={item.images ?? []}
          alt={item.name}
          tone="person"
          height={imageHeight ?? 'var(--swap-image-h)'}
        />
      ) : (
        <div
          className={styles.wantedSlot}
          style={{ height: imageHeight ?? 'var(--swap-image-h)' }}
        >
          <CategoryIcon category={item.category} size={40} weight={1.4} />
        </div>
      )}
      <div className={styles.caption}>
        <div className={styles.captionText}>
          <div className={styles.label}>{label}</div>
          <div className={styles.itemName}>{item.name}</div>
          {/* On a phone the condition ends the specs line, as one more
              detail of the item, so the tile's foot holds only the money
              (Hillary, 2026-12-09). */}
          {specs.length > 0 || condition ? (
            <div className={styles.specs}>
              {specs.join(' · ')}
              {condition ? (
                <span className={styles.phoneCondition}>
                  {specs.length > 0 ? ' · ' : ''}
                  {condition}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
        {/* As on a sale card: the amount, and the condition under it. With
            no cash on this side, the condition stands there alone. On a
            phone the condition is in the specs line instead. */}
        {cash || condition || offersOnly ? (
          <div
            className={
              cash || offersOnly ? styles.terms : [styles.terms, styles.wideOnly].join(' ')
            }
          >
            {cash ? (
              <span className={styles.cash}>
                {cashUpTo ? <span className={styles.upTo}>+ up to </span> : null}
                {cash}
              </span>
            ) : null}
            {/* The condition, and "Offers only" under it when contact waits
                for an accepted offer. */}
            {condition || offersOnly ? (
              <span className={styles.conditionLine}>
                {condition ? (
                  <span className={[styles.condition, styles.wideOnly].join(' ')}>
                    {condition}
                  </span>
                ) : null}
                {offersOnly ? <span className={styles.condition}>Offers only</span> : null}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
