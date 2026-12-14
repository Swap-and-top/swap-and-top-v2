'use client';

/**
 * Sale listing detail.
 *
 * One white card, joined to its photo as a swap's side is: the photo on top,
 * then the item's name and price, its details in a ruled grid, and a last
 * row of where, when and whether the price moves, with save, share and
 * report opposite. Every rule runs edge to edge.
 *
 * The specification grid is the part a buyer actually reads, and it is what the
 * search filters were built against — showing specs in the same shape they are
 * filtered in reinforces the platform's one real advantage.
 *
 * Wireframe artboard: `DetailDealer`.
 */

import {
  useListingStatus,
  storeOf,
  posterOf,
  takesOffers,
  useOwnsListing,
  type SaleListing,
} from '@snt/core';
import {
  CardBand,
  AppHeader,
  Caption,
  CardActions,
  ListingActions,
  OfferButton,
  OffersReceived,
  PhotoGallery,
  PosterRow,
  Screen,
  ScreenBody,
  StoreRow,
  specRowsFor,
} from '@snt/ui';

import {
  KEPT_BACK_NOTE,
  RevealAction,
  useContactKeptBack,
} from '../RevealAction';
import { OwnerControls, StatusTag, contactsShown } from './OwnerTools';
import { useListingReport } from '../ReportSheet';
import styles from './SaleDetail.module.css';
import { PreviewBanner } from './PreviewBanner';
import { SponsorBanner } from '../sponsor/SponsorBanner';
import sponsorStyles from '../sponsor/SponsorBanner.module.css';
import { doneWords } from './doneWords';

export function SaleDetail({
  listing,
  preview = false,
}: {
  listing: SaleListing;
  /**
   * A buyer preview, for the owner: the page exactly as a buyer sees it, the
   * owner's own tools hidden, under a banner saying so.
   */
  preview?: boolean;
}) {
  const store = storeOf(listing);
  const owner = posterOf(listing);
  /** Your own listing, or your store's: your panel in place of a buyer's
      actions. */
  const owns = useOwnsListing(listing);
  const mine = !preview && owns;
  /** Sold: the band across its card's top, for anyone who opens
      it, the owner in place of the pill. Read from the listing itself, so
      the band is in the page from its first paint, not added once the
      signed in person is known. */
  const done = useListingStatus(listing) === 'sold';
  const report = useListingReport(listing.id, listing.title, mine || preview);
  /** The poster shares their details only once they accept an offer. */
  const keptBack = useContactKeptBack(listing);

  const dropped =
    listing.previousPrice !== undefined &&
    listing.previousPrice > listing.price;

  const facts = specRowsFor(listing.item);
  // Short facts sit two to a row, then the prose ones a row each. An odd
  // number of short ones leaves the last without a neighbour, so an empty
  // cell fills the gap: the grid stays a grid, and its rules run right across.
  const short = facts.filter((fact) => !fact.wide);
  const prose = facts.filter((fact) => fact.wide);

  return (
    <Screen surface>
      {/* The same header as the feed, so the site does not change face on
          the way into a listing. */}
      <AppHeader />
      {preview ? <PreviewBanner /> : null}

      <div className={styles.panel}>
        {/* Your own listing: Boost this listing, above its card. */}
        {mine ? (
          <SponsorBanner listing={listing} className={sponsorStyles.above} />
        ) : null}
        {/* The post is one white card: the photo on top, then the item's
            name and price, its details in a ruled grid, and a last row of
            where and when, with save, share and report. */}
        <section className={styles.card}>
          {/* Done: a band across the top saying so and when. */}
          {done ? <CardBand>{doneWords(listing)}</CardBand> : null}
          <div className={styles.media}>
            <PhotoGallery
              images={listing.item.images}
              alt={listing.item.name}
              tone={store ? 'store' : 'person'}
              className={styles.photo}
            />
          </div>

          {/* Everything under the photo is set in from the card's edges,
              rules too, as the feed card's line above a store is. */}
          <div className={styles.body}>
            <div className={styles.heading}>
              <h1 className={styles.name}>{listing.item.name}</h1>
              {/* A drop shows the old price struck through beside the new. */}
              <span className={styles.price}>
                {dropped ? (
                  <s className={styles.wasPrice}>
                    <span className="snt-visually-hidden">Was </span>$
                    {listing.previousPrice}
                  </s>
                ) : null}
                ${listing.price}
              </span>
            </div>

            {facts.length > 0 ? (
              <dl className={styles.facts}>
                {short.map((fact, i) => (
                  <div
                    key={fact.label}
                    className={[
                      styles.fact,
                      // An odd one out takes the whole row, no empty cell beside it.
                      short.length % 2 === 1 && i === short.length - 1 ? styles.factWide : '',
                    ].join(' ')}
                  >
                    <dt>{fact.label}</dt>
                    <dd>{fact.value}</dd>
                  </div>
                ))}
                {prose.map((fact) => (
                  <div
                    key={fact.label}
                    className={[styles.fact, styles.factWide].join(' ')}
                  >
                    <dt>{fact.label}</dt>
                    <dd>{fact.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}

            {/* The last row: where, when and whether the price moves, with
                save, share and report opposite. */}
            <div className={[styles.summary, mine ? styles.summaryMine : ''].filter(Boolean).join(' ')}>
              <ul className={styles.meta}>
                {/* The seller takes a trade-in towards it: said first. */}
                {listing.acceptsSwaps ? (
                  <li>Swaps accepted</li>
                ) : null}
                <li>{listing.location}</li>
                <li>{listing.postedLabel}</li>
                {listing.negotiable ? <li>Negotiable</li> : null}
                {mine ? (
                  <>
                    <li>
                      {listing.viewCount}{' '}
                      {listing.viewCount === 1 ? 'view' : 'views'}
                    </li>
                    {contactsShown(listing) ? <li>{contactsShown(listing)}</li> : null}
                  </>
                ) : null}
              </ul>
              <CardActions
                listingId={listing.id}
                href={`/listing/${listing.slug}`}
                title={listing.title}
                save={!mine}
                onReport={report.onReport}
                // Your own listing's status, where Save and Report would be.
                leading={mine && !done ? <StatusTag listing={listing} /> : undefined}
                inline={mine}
              />
              {report.sheet}
            </div>

            {/* Changing it, in the card, under all of it. */}
            {mine ? (
              <div className={styles.edit}>
                <OwnerControls listing={listing} />
              </div>
            ) : null}
          </div>
        </section>
      </div>

      <ScreenBody>
        {mine ? null : (
          <>
            <div className={styles.identity}>
              {store ? (
                <StoreRow store={store} />
              ) : owner ? (
                <PosterRow user={owner} />
              ) : null}
            </div>

            {/* What to do about it, right under who is selling it. */}
            <div className={styles.contact}>
              <ListingActions
                rows={takesOffers(listing)}
                caption={
                  <Caption>
                    {keptBack
                      ? KEPT_BACK_NOTE
                      : 'No account needed · meet in public, check the device before paying'}
                  </Caption>
                }
              >
                {/* Where the seller takes offers (negotiable, swaps
                    accepted, or their number shared only after an offer):
                    cash, or a swap where they take swaps. */}
                {takesOffers(listing) ? (
                  <OfferButton
                    preview={preview}
                    listing={listing}
                    size="lg"
                    block
                  />
                ) : null}
                {keptBack ? null : (
                  <RevealAction
                    listingId={listing.id}
                    ownerId={listing.ownerId}
                    channels={listing.contactChannels}
                    signedInOnly={listing.contactSignedInOnly}
                    offerFirst={takesOffers(listing)}
                  />
                )}
              </ListingActions>
            </div>
          </>
        )}

        {/* Only the owner sees these: the trade-ins offered towards it. */}
        {takesOffers(listing) && !preview ? (
          <OffersReceived listing={listing} />
        ) : null}
      </ScreenBody>
    </Screen>
  );
}
