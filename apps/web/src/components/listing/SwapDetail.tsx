'use client';

/**
 * Swap listing detail.
 *
 * Note the primary action: "Make an offer", not "contact seller".
 * A swap is a proposal, so the natural response is a counter-proposal.
 * Revealing the number is secondary.
 *
 * Laid out as the first app did it: each side of the swap is one band — the
 * picture on the left, and beside it, on that side's colour, everything about
 * the item. What they have in blue, on top; what they are looking for in
 * green, under it. Nothing about either item is repeated further down; only
 * what belongs to the listing as a whole follows.
 *
 * Defects are shown with the rest rather than buried — a trade-in's flaws
 * are exactly what a counterparty needs, and hiding them produces failed
 * meetings and reports.
 *
 * Wireframe artboard: `DetailSwap`.
 */

import {
  useListingStatus,
  posterOf,
  offerCountFor,
  useOfferStore,
  useOwnsListing,
  type Item,
  type SwapListing,
} from '@snt/core';
import {
  CardBand,
  AppHeader,
  Caption,
  CardActions,
  ListingActions,
  OfferButton,
  OffersReceived,
  Panel,
  PhotoGallery,
  PosterRow,
  Screen,
  ScreenBody,
  specRowsFor,
  swapTerms,
} from '@snt/ui';
import { CategoryIcon } from '@snt/ui/icons';
import {
  KEPT_BACK_NOTE,
  RevealAction,
  useContactKeptBack,
} from '../RevealAction';
import { OwnerControls, StatusTag, contactsShown } from './OwnerTools';
import { useListingReport } from '../ReportSheet';
import styles from './SwapDetail.module.css';
import { PreviewBanner } from './PreviewBanner';
import { SponsorBanner } from '../sponsor/SponsorBanner';
import sponsorStyles from '../sponsor/SponsorBanner.module.css';
import { doneWords } from './doneWords';

export function SwapDetail({
  listing,
  preview = false,
}: {
  listing: SwapListing;
  /**
   * A buyer preview, for the owner: the page exactly as a buyer sees it, the
   * owner's own tools hidden, under a banner saying so.
   */
  preview?: boolean;
}) {
  const owner = posterOf(listing);
  const offers = useOfferStore((store) => store.offers);
  const offerCount = offerCountFor(offers, listing.id, listing.offerCount);
  /** Your own swap: worded from your side, with your panel in place of a
      buyer's actions. */
  const owns = useOwnsListing(listing);
  const mine = !preview && owns;
  /** Swapped: the band across its card's top, for anyone who opens
      it, the owner in place of the pill. Read from the listing itself, so
      the band is in the page from its first paint, not added once the
      signed in person is known. */
  const done = useListingStatus(listing) === 'sold';
  const report = useListingReport(listing.id, listing.title, mine || preview);
  /** The poster shares their details only once they accept an offer. */
  const keptBack = useContactKeptBack(listing);

  /** Who pays, worded as on the cards, or from your side on your own. */
  const terms = swapTerms(
    listing.cashDirection,
    listing.cashAmount,
    mine,
    listing.cashUpTo,
  );

  return (
    <Screen surface>
      {/* The same header as the feed, so the site does not change face on
          the way into a listing. Save and share are in the page. */}
      <AppHeader />
      {preview ? <PreviewBanner /> : null}

      {/* The swap — the reason this screen exists: what they have, then what
          they are looking for, each with its details beside its picture. */}
      <div className={styles.panel}>
        {/* Your own swap: Boost this listing, above its card. */}
        {mine ? (
          <SponsorBanner listing={listing} className={sponsorStyles.above} />
        ) : null}
        {/* One white card round both sides and the save and share icons, so
            the swap reads as a single post. */}
        <Panel xl className={styles.card}>
          {/* Done: a band across the top saying so and when. */}
          {done ? <CardBand className={styles.doneBand}>{doneWords(listing)}</CardBand> : null}
          <SwapSideBand
            tone="has"
            label={mine ? 'You have' : 'Has'}
            item={listing.has}
            cash={terms.cashSide === 'has' ? listing.cashAmount : undefined}
            cashUpTo={listing.cashUpTo}
          />
          <SwapSideBand
            tone="wants"
            label={mine ? 'You want' : 'Looking for'}
            item={listing.wants}
            cash={terms.cashSide === 'wants' ? listing.cashAmount : undefined}
          />

          {/* The post's own facts, under both bands: who adds cash, then
              where it is and how it is doing — with save, share and report
              opposite the first line. */}
          <div className={styles.summary}>
            {/* On your own swap, its status heads its facts. */}
            {mine && !done ? (
              <StatusTag listing={listing} className={styles.status} />
            ) : null}
            {/* In the colour of the side the cash comes with: blue when they
                add it to what they have, green when you add it to what they
                are looking for. A straight swap stays plain. */}
            <div
              className={[
                styles.terms,
                terms.cashSide === 'has' ? styles.termsHas : '',
                terms.cashSide === 'wants' ? styles.termsWants : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {terms.cashNote}
            </div>
            <CardActions
              listingId={listing.id}
              href={`/listing/${listing.slug}`}
              title={listing.title}
              save={!mine}
              onReport={report.onReport}
            />
            {report.sheet}
            <ul className={styles.meta}>
              <li>{listing.location}</li>
              <li>{listing.postedLabel}</li>
              <li>
                {listing.viewCount}{' '}
                {listing.viewCount === 1 ? 'view' : 'views'} today
              </li>
              {/* On your own swap the offers are listed under it, with their
                  count, so here the line says how many asked for your
                  details instead. */}
              {mine ? (
                <li>{contactsShown(listing)}</li>
              ) : (
                <li>
                  {offerCount} {offerCount === 1 ? 'offer' : 'offers'}
                </li>
              )}
            </ul>
            {/* Changing it, in the card, under all of it. */}
            {mine ? (
              <div className={styles.edit}>
                <OwnerControls listing={listing} />
              </div>
            ) : null}
          </div>
        </Panel>
      </div>

      <ScreenBody>
        {mine ? null : (
          <>
            <div className={styles.identity}>
              {owner ? <PosterRow user={owner} /> : null}
            </div>

            {/* What to do about it, right under who posted it. */}
            <div className={styles.actions}>
              <ListingActions
                rows
                caption={
                  <Caption>
                    {keptBack
                      ? KEPT_BACK_NOTE
                      : 'Meet in public · check the device is not locked before swapping'}
                  </Caption>
                }
              >
                {/* A swap is a proposal, so the reply is a counter-proposal:
                    this opens the offer sheet. */}
                <OfferButton
                  preview={preview}
                  listing={listing}
                  size="lg"
                  block
                />
                {keptBack ? null : (
                  <RevealAction
                    listingId={listing.id}
                    ownerId={listing.ownerId}
                    channels={listing.contactChannels}
                    signedInOnly={listing.contactSignedInOnly}
                    offerFirst
                  />
                )}
              </ListingActions>
            </div>
          </>
        )}

        {/* Only the owner sees these: the offers made on this swap. */}
        <div className={styles.offers}>
          {preview ? null : <OffersReceived listing={listing} />}
        </div>
      </ScreenBody>
    </Screen>
  );
}

/**
 * One side of the swap: its picture, and beside it everything known about the
 * item, on that side's colour. What they have is photographed; what they want
 * is described, never pictured, so its picture is the category's icon.
 */
function SwapSideBand({
  tone,
  label,
  item,
  cash,
  cashUpTo = false,
}: {
  tone: 'has' | 'wants';
  label: string;
  item: Item;
  /** Cash that comes with this side, if any. */
  cash?: number;
  /** The cash is a ceiling: "up to +$600". */
  cashUpTo?: boolean;
}) {
  const facts = specRowsFor(item);
  // Short facts sit two to a row, then the prose ones a row each. An odd
  // number of short ones leaves the last without a neighbour, so an empty
  // cell fills the gap: the grid stays a grid, and its rules run right across.
  const short = facts.filter((fact) => !fact.wide);
  const prose = facts.filter((fact) => fact.wide);

  return (
    <section className={styles.side}>
      {/* The side's name sits over its band, in the band's colour. */}
      <h2
        className={[
          styles.sideLabel,
          tone === 'has' ? styles.sideLabelHas : styles.sideLabelWants,
        ].join(' ')}
      >
        {label}
      </h2>
      <div className={[styles.band, styles[tone]].join(' ')}>
        <div className={styles.media}>
          {/* What they want shows its photo too, when they added one. */}
          {tone === 'has' || item.images.length > 0 ? (
            <PhotoGallery
              images={item.images}
              alt={item.name}
              tone="person"
              className={styles.photo}
            />
          ) : (
            <div className={styles.wantedSlot}>
              <CategoryIcon category={item.category} size={56} weight={1.4} />
            </div>
          )}
        </div>

        <div className={styles.info}>
          <div className={styles.heading}>
            <div className={styles.nameRow}>
              <h3 className={styles.name}>{item.name}</h3>
              {cash ? (
                <span className={styles.cash}>
                  {/* A ceiling reads "+ up to $600", "+ up to" small. */}
                  {cashUpTo ? (
                    <span className={styles.cashUpTo}>+ up to </span>
                  ) : (
                    '+'
                  )}
                  ${cash}
                </span>
              ) : null}
            </div>
          </div>

          {/* The details, set as on a sale listing: a grid of cells, each a
              small label over its value, ruled apart. */}
          {facts.length > 0 ? (
            <dl className={styles.facts}>
              {short.map((fact) => (
                <div key={fact.label} className={styles.fact}>
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
              {short.length % 2 === 1 ? (
                <div className={styles.fact} aria-hidden />
              ) : null}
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
          ) : (
            // Only a name: one cell says no details were given, beside an
            // empty one as on the Has side, so the side keeps its rules and reads as information, not a
            // gap (Hillary, 2026-12-09). Not the category: what they want
            // takes the category of what they have when posted, so it can
            // be wrong (an iPhone wanted for a console).
            <dl className={styles.facts}>
              <div className={styles.fact}>
                <dt>Details</dt>
                <dd>Not given</dd>
              </div>
              <div className={styles.fact} aria-hidden />
            </dl>
          )}
        </div>
      </div>
    </section>
  );
}
