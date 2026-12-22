'use client';

/**
 * Request listing detail.
 *
 * Set as a sale listing is (see SaleDetail): one white card with the item,
 * the budget, the details in a ruled grid, and a last row of where and
 * when. A wanted item is never photographed, so the card has no picture:
 * it starts with the item, in the green of what is wanted. A wanted post is
 * cash only; someone with something to trade in posts a swap. The primary
 * action is "Make an offer", which is the lead.
 */

import {
  useListingStatus,
  posterOf,
  type RequestListing,
  offerCountFor,
  useOfferStore,
  useOwnsListing,
  useSessionStore,
  type Item,
} from '@snt/core';
import {
  CardBand,
  AppHeader,
  Caption,
  CardActions,
  ListingActions,
  Note,
  OfferButton,
  OffersReceived,
  PosterRow,
  Screen,
  ScreenBody,
  specRowsFor,
  Stack,
} from '@snt/ui';
import { BinocularsIcon, InfoIcon } from '@snt/ui/icons';
import {
  KEPT_BACK_NOTE,
  RevealAction,
  useContactKeptBack,
} from '../RevealAction';
import { OwnerControls, StatusTag, contactsShown } from './OwnerTools';
import { useListingReport } from '../ReportSheet';
import card from './SaleDetail.module.css';
import styles from './RequestDetail.module.css';
import { PreviewBanner } from './PreviewBanner';
import { SponsorBanner } from '../sponsor/SponsorBanner';
import sponsorStyles from '../sponsor/SponsorBanner.module.css';
import { doneWords } from './doneWords';

export function RequestDetail({
  listing,
  preview = false,
}: {
  listing: RequestListing;
  /**
   * A buyer preview, for the owner: the page exactly as a buyer sees it, the
   * owner's own tools hidden, under a banner saying so.
   */
  preview?: boolean;
}) {
  const owner = posterOf(listing);
  const offers = useOfferStore((store) => store.offers);
  const responses = offerCountFor(offers, listing.id, listing.responseCount);
  /** Your own post: worded from your side, with your controls in place of a
      buyer's actions. */
  const owns = useOwnsListing(listing);
  const mine = !preview && owns;
  /** They own or work for a store: the only ones a "no store offers" note is for. */
  const hasStore = useSessionStore((state) => (state.viewer?.stores.length ?? 0) > 0);
  /** Found: the band across its card's top, for anyone who opens
      it, the owner in place of the pill. Read from the listing itself, so
      the band is in the page from its first paint, not added once the
      signed in person is known. */
  const done = useListingStatus(listing) === 'sold';
  const report = useListingReport(listing.id, listing.title, mine || preview);
  /** The poster shares their details only once they accept an offer. */
  const keptBack = useContactKeptBack(listing);

  const budgetLabel = mine ? 'Your budget, up to' : 'Budget up to';

  return (
    <Screen surface>
      {/* The same header as the feed, so the site does not change face on
          the way into a listing. */}
      <AppHeader />
      {preview ? <PreviewBanner /> : null}

      <div className={card.panel}>
        {/* Your own Wanted listing: Boost this listing, above its card. */}
        {mine ? (
          <SponsorBanner listing={listing} className={sponsorStyles.above} />
        ) : null}
        <section className={card.card}>
          {/* Done: a band across the top saying so and when. */}
          {done ? <CardBand>{doneWords(listing)}</CardBand> : null}
          <div className={card.body}>
            {/* The post on the same pale green panel as its card in the
                feed (WantedCard): the Wanted label, the item and budget
                and its details; where and when stay on white below
                (Hillary, 2026-12-10). */}
            <div className={styles.panel}>
            {/* Wanted on the left; when it was posted and, for anyone
                but the poster, how many responded, on the right, as the
                feed card has its time (Hillary, 2026-12-10). */}
            <div className={styles.labelRow}>
              <span className={styles.label}>
                <span className={styles.labelIcon}>
                  <BinocularsIcon size={14} />
                </span>
                Wanted
              </span>
              <span className={styles.when}>
                {listing.postedLabel}
                {mine
                  ? null
                  : ` · ${responses} ${responses === 1 ? 'response' : 'responses'}`}
              </span>
            </div>

            {/* The item wanted, its budget opposite. */}
            {/* No "Looking for" over the name: Wanted above says it
                (Hillary, 2026-12-10). The name sits level with the amount. */}
            <div className={[card.heading, styles.heading].join(' ')}>
              <div className={styles.what}>
                <h1 className={[card.name, styles.wantedName].join(' ')}>
                  {listing.wants.name}
                </h1>
              </div>
              <span className={styles.budget}>
                <span className={styles.kicker}>{budgetLabel}</span>
                <span className={card.price}>${listing.budget}</span>
              </span>
            </div>

            <FactGrid item={listing.wants} />
            </div>

            {/* The last row: where, with save, share and report
                opposite. */}
            <div className={[card.summary, styles.summary, mine ? card.summaryMine : ''].filter(Boolean).join(' ')}>
              <ul className={card.meta}>
                <li>{listing.location}</li>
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
                tone="wanted"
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
              <div className={card.edit}>
                <OwnerControls listing={listing} />
              </div>
            ) : null}
          </div>
        </section>
      </div>

      <ScreenBody>
        <Stack gap={6}>
          {!mine && owner ? <PosterRow user={owner} /> : null}

          {/* What to do about it, right under who posted it. */}
          {mine ? null : (
            <ListingActions
              rows
              caption={
                <Caption>
                  {keptBack
                    ? KEPT_BACK_NOTE
                    : 'Meet in public · check the item before you pay'}
                </Caption>
              }
            >
              {/* Opens the offer sheet. */}
              <OfferButton
                listing={listing}
                size="lg"
                block
                preview={preview}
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
          )}

          {/* Only the owner sees these: the offers made on this post. */}
          {preview ? null : <OffersReceived listing={listing} />}

          {/* Only for someone with a store, and only when the poster has
              turned store offers off, so they know before they try; they
              can still offer as themselves (Hillary, 2026-12-22). */}
          {mine || listing.allowStoreOffers || !hasStore ? null : (
            <Note icon={<InfoIcon size={17} />} tone="subtle">
              No offers from stores
            </Note>
          )}
        </Stack>
      </ScreenBody>
    </Screen>
  );
}

/**
 * An item's details in the card's ruled grid: short facts two to a row,
 * prose a row each, an odd one out matched with an empty cell so every rule
 * runs across.
 */
function FactGrid({ item }: { item: Item }) {
  const facts = specRowsFor(item);
  if (facts.length === 0) return null;
  const short = facts.filter((fact) => !fact.wide);
  const prose = facts.filter((fact) => fact.wide);
  return (
    <dl className={card.facts}>
      {short.map((fact, i) => (
        <div
          key={fact.label}
          className={[
            card.fact,
            // An odd one out takes the whole row, no empty cell beside it.
            short.length % 2 === 1 && i === short.length - 1 ? card.factWide : '',
          ].join(' ')}
        >
          <dt>{fact.label}</dt>
          <dd>{fact.value}</dd>
        </div>
      ))}
      {prose.map((fact) => (
        <div key={fact.label} className={[card.fact, card.factWide].join(' ')}>
          <dt>{fact.label}</dt>
          <dd>{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}
