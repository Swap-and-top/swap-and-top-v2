/**
 * CompactListingRow and GridCard.
 *
 * Reduced forms of the same cards, for Saved lists and the storefront grid.
 */

import Link from 'next/link';
import type { Listing, SwapListing } from '@snt/core';
import { posterOf, storeOf } from '@snt/core';
import { ImagePlaceholder, listingPhoto } from '../primitives/Placeholder';
import { Bone } from '../primitives/Skeleton';
import { Panel } from '../primitives/Surface';
import { CashAmount, ItemName, Price } from '../primitives/Text';
import { specParts } from '../primitives/SpecGrid';
import { swapTerms } from '../format';
import { SellerIcon } from './SellerIcon';
import styles from './CompactCards.module.css';

function isGone(listing: Listing): boolean {
  return (
    listing.status === 'sold' ||
    listing.status === 'withdrawn' ||
    listing.status === 'expired'
  );
}

/** Horizontal line item. Used by Saved. */
export function CompactListingRow({ listing }: { listing: Listing }) {
  const gone = isGone(listing);
  const store = storeOf(listing);
  const owner = posterOf(listing);

  const dropped =
    listing.type === 'sale' &&
    listing.previousPrice !== undefined &&
    listing.previousPrice > listing.price;

  return (
    <Panel className={styles.rowPanel}>
      <Link
        href={`/listing/${listing.slug}`}
        className={[styles.row, gone ? styles.rowGone : '']
          .filter(Boolean)
          .join(' ')}
      >
        <ImagePlaceholder
          src={listingPhoto(listing)}
          height={74}
          width={74}
          small
          className={[
            styles.thumb,
            // A request has no photo: its slot is brand green, like the
            // "Looking for" side of a swap.
            listing.type === 'request' ? styles.thumbWanted : '',
          ]
            .filter(Boolean)
            .join(' ')}
        />

        <div className={styles.rowBody}>
          {/* The item first, in bold; then what it costs; then who has it. */}
          {listing.type === 'swap' ? (
            <SwapLines listing={listing} />
          ) : (
            <div className={styles.rowTitle}>
              <ListingName listing={listing} bold />
            </div>
          )}

          <div className={styles.rowTop}>
            {listing.type === 'sale' ? (
              <>
                {/* A price drop shows the old price struck through, beside
                    the current one. */}
                {dropped ? (
                  <s className={styles.wasPrice}>
                    <span className="snt-visually-hidden">Was </span>
                    {`$${listing.previousPrice}`}
                  </s>
                ) : null}
                <Price amount={listing.price} size="sm" />
              </>
            ) : null}

            {listing.type === 'request' ? (
              <Price amount={listing.budget} size="sm" />
            ) : null}

            {/* Gone: a small grey pill, as a listing's status is. */}
            {gone ? <span className={styles.gone}>Gone</span> : null}
          </div>

          <div className={styles.rowMeta}>
            {/* Who is selling: a store, or a person. */}
            <strong className={styles.seller}>
              <SellerIcon kind={store ? 'store' : 'person'} />
              {store?.name ?? owner?.displayName ?? 'Unknown seller'}
            </strong>{' '}
            · {gone ? listing.postedLabel : listing.location}
          </div>
        </div>
      </Link>
    </Panel>
  );
}

/**
 * A swap in a row, as two plain lines so neither side is mistaken for the
 * other: "Has" and what the poster is offering, then "Looking for" and what
 * they are after. Any cash sits on the side that adds it — theirs if they
 * add, the wanted side if whoever takes the swap adds — in that side's
 * colour: blue with what they have, green with what they are looking for.
 */
function SwapLines({ listing }: { listing: SwapListing }) {
  const { cashSide } = swapTerms(listing.cashDirection, listing.cashAmount);
  const cash =
    listing.cashAmount !== undefined ? (
      <>
        {' '}
        <CashAmount
          amount={listing.cashAmount}
          className={cashSide === 'wants' ? styles.cashWanted : undefined}
        />
      </>
    ) : null;

  return (
    <div className={styles.rowTitle}>
      <div>
        <span className={styles.sideLabel}>Has</span>{' '}
        <ItemName side="owned" bold className={styles.nameBold}>
          {listing.has.name}
        </ItemName>
        {cashSide === 'has' ? cash : null}
      </div>
      <div className={styles.wantsLine}>
        <span className={styles.sideLabel}>Looking for</span>{' '}
        <ItemName side="wanted" className={styles.nameBold}>
          {listing.wants.name}
        </ItemName>
        {cashSide === 'wants' ? cash : null}
      </div>
    </div>
  );
}

/** Two-up grid of small cards. Used by the storefront. */
export function GridCardList({ listings }: { listings: Listing[] }) {
  return (
    <div className={styles.gridWrap}>
      {listings.map((listing) => (
        <GridCard key={listing.id} listing={listing} />
      ))}
    </div>
  );
}

/** A Saved row while it loads: the same card, the photo square and lines in
    bones. */
export function CompactListingRowSkeleton() {
  return (
    <Panel className={styles.rowPanel}>
      <div className={styles.row} aria-hidden>
        <Bone shape="block" width={74} height={74} className={styles.thumb} />
        <div className={styles.rowBody}>
          <Bone width="70%" height={15} />
          <Bone width={60} height={16} style={{ marginTop: 8 }} />
          <Bone width="45%" height={11} style={{ marginTop: 8 }} />
        </div>
      </div>
    </Panel>
  );
}

/** The grid while its listings load: small cards in bones, in the same grid. */
export function GridCardListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className={styles.gridWrap} aria-busy aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <Panel key={i} clip>
          <Bone shape="block" height={82} style={{ borderRadius: 0 }} />
          {/* As the card: the name, its details, then the price at the foot. */}
          <div className={styles.gridBody}>
            {/* Each bone in a line as tall as the card's own (14, 16 and the
                price's 20), so the skeleton is the card's height. */}
            <div style={{ display: 'flex', alignItems: 'center', height: 14 }}>
              <Bone width="85%" height={12} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', height: 16 }}>
              <Bone width="60%" height={10} />
            </div>
            <div className={styles.gridPrice}>
              <div style={{ display: 'flex', alignItems: 'center', height: 20 }}>
                <Bone width={48} height={16} />
              </div>
            </div>
          </div>
        </Panel>
      ))}
    </div>
  );
}

export function GridCard({ listing }: { listing: Listing }) {
  const price =
    listing.type === 'sale'
      ? listing.price
      : listing.type === 'request'
        ? listing.budget
        : undefined;

  return (
    // As a feed card, made small: the name first, in bold, its details in
    // grey on the line under it, and the price at the foot, level across
    // the row.
    <Link href={`/listing/${listing.slug}`} className={styles.grid}>
      <Panel clip className={styles.gridPanel}>
        <ImagePlaceholder src={listingPhoto(listing)} height={82} flush small />
        <div className={styles.gridBody}>
          {listing.type === 'sale' || listing.type === 'auction' ? (
            <>
              <div className={styles.gridTitle}>
                <ItemName side="owned" bold className={styles.nameBold}>
                  {listing.item.name}
                </ItemName>
              </div>
              {specParts(listing.item, 2).length > 0 ? (
                <div className={styles.gridSpecs}>{specParts(listing.item, 2).join(' · ')}</div>
              ) : null}
            </>
          ) : (
            <div className={styles.gridTitle}>
              <ListingName listing={listing} specLimit={2} bold />
            </div>
          )}
          <div className={styles.gridPrice}>
            {price !== undefined ? <Price amount={price} size="sm" /> : null}
            {listing.type === 'swap' && listing.cashAmount ? <CashAmount amount={listing.cashAmount} /> : null}
          </div>
        </div>
      </Panel>
    </Link>
  );
}

/**
 * A listing's name in a compact card, with the item names coloured by side —
 * blue for owned, green for wanted — and a sale's specs trailing in grey.
 */
function ListingName({
  listing,
  specLimit = 3,
  bold = false,
}: {
  listing: Listing;
  specLimit?: number;
  /** Item names in bold; the words and specs around them stay as they are. */
  bold?: boolean;
}) {
  const name = bold ? styles.nameBold : undefined;

  switch (listing.type) {
    case 'swap':
      return (
        <>
          <ItemName side="owned" bold={bold} className={name}>
            {listing.has.name}
          </ItemName>{' '}
          for{' '}
          <ItemName side="wanted" className={name}>
            {listing.wants.name}
          </ItemName>
        </>
      );
    case 'request':
      return (
        <ItemName side="wanted" className={name}>
          {listing.wants.name}
        </ItemName>
      );
    case 'sale':
    case 'auction': {
      const specs = specParts(listing.item, specLimit);
      return (
        <>
          <ItemName side="owned" bold={bold} className={name}>
            {listing.item.name}
          </ItemName>
          {specs.length > 0 ? (
            <span className={styles.specs}> · {specs.join(' · ')}</span>
          ) : null}
        </>
      );
    }
  }
}
