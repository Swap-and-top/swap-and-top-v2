'use client';

/**
 * OfferCard — one offer, as a card.
 *
 * The same card on both sides. To the listing's owner it shows who is
 * offering and lets them accept or decline. To the person who made it, it
 * shows which listing it was for and lets them withdraw it. Once accepted,
 * either way, it turns into the introduction: the ways the other person can
 * be reached, shown at once, with a first WhatsApp message ready. That is
 * where an offer is meant to end — it opens the conversation, it does not
 * replace it.
 */

import { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  CONDITION_LABELS,
  contactWaysFor,
  getListing,
  getStore,
  getUser,
  setOfferStateOptimistically,
  useChatStore,
  whatsappNumberOf,
  type ContactWays,
  type OfferableListing,
  type Offer,
  type OfferState,
} from '@snt/core';
import { SellerIcon } from '../cards/SellerIcon';
import { WAY_META, hrefFor, waysOffered } from '../contact/ContactWays';
import { Button } from '../primitives/Button';
import { MessageIcon } from '../icons';
import { Bone } from '../primitives/Skeleton';
import { ConfirmedDealsBadge } from '../primitives/Trust';
import { cashLine, OFFER_STATE_LABELS } from './offerWords';
import styles from './Offers.module.css';

/** The answer, in a pill of its colour where the time was, as a
    listing's Live is (Hillary, 2026-12-14). */
const STATE_WORD: Record<Exclude<OfferState, 'pending'>, string | undefined> = {
  accepted: styles.wordAccepted,
  declined: styles.wordDeclined,
  withdrawn: undefined,
};

/** How long a message with Undo stays up: two seconds past the usual 2.5. */
const UNDO_TOAST_MS = 4500;

const DONE: Record<Exclude<OfferState, 'pending'>, string> = {
  accepted: 'Offer accepted',
  declined: 'Offer declined',
  withdrawn: 'Offer withdrawn',
};

export function OfferCard({
  offer,
  view,
  underListing = false,
}: {
  offer: Offer;
  /** `received`: the reader owns the listing. `made`: the reader sent it. */
  view: 'received' | 'made';
  /** Shown where the listing is already in view (under it on Offers, or in
      the sheet opened from it): a made offer then says only who it went to,
      not which listing. */
  underListing?: boolean;
}) {
  /** The chat on its way, so Message shows the spinner. */
  const [opening, setOpening] = useState(false);
  /** Which answer is on its way, so its button shows the spinner. */
  const [working, setWorking] = useState<OfferState | null>(null);
  const listing = getListing(offer.listingId);
  if (!listing || listing.type === 'auction') {
    return null;
  }
  // A swap or a request, or a sale an offer was made on.
  const target: OfferableListing = listing;
  const readerIsOwner = view === 'received';

  // The other person: the offerer to the owner, the owner to the offerer.
  const otherId = readerIsOwner ? offer.fromUserId : listing.ownerId;
  const other = getUser(otherId);
  const otherStore = getStore(other?.storeId);
  const otherName =
    (readerIsOwner ? offer.fromName : offer.ownerName) ?? otherStore?.name ?? other?.displayName ?? 'Someone';

  const cash = cashLine(offer, target, readerIsOwner);
  const wanted =
    target.type === 'sale' ? target.item.name : target.wants.name;

  async function change(next: Exclude<OfferState, 'pending'>) {
    setWorking(next);
    try {
      await setOfferStateOptimistically(offer.id, next);
      // A decline or an accept can be undone at once, from the message.
      // A decline can also be undone later, from the card. An accept only
      // here: in the real system the other person is told, and sees your
      // details, once this moment has passed, so until then nothing has
      // been shared and the undo is real. After it, it cannot be taken back.
      if (next === 'declined' || next === 'accepted') {
        toast.success(DONE[next], {
          action: { label: 'Undo', onClick: () => void undo(next) },
          duration: UNDO_TOAST_MS,
        });
      } else {
        toast.success(DONE[next]);
      }
    } catch {
      toast.error('That did not go through. Try again.');
    } finally {
      setWorking(null);
    }
  }

  /** An accepted or declined offer back to waiting, to decide again. */
  async function undo(was: 'accepted' | 'declined') {
    try {
      await setOfferStateOptimistically(offer.id, 'pending');
      toast.success(
        was === 'declined'
          ? 'Decline undone. You can accept it now.'
          : 'Accept undone. Nothing was shared.',
      );
    } catch {
      toast.error('That did not go through. Try again.');
    }
  }

  // The other person's ways: the owner's, as on the listing; the offerer's,
  // as they chose for this offer. Real ones from the server once accepted;
  // the sample ones only for offers not in the database.
  const otherWays: ContactWays = offer.contact
    ? { phone: offer.contact.phone, call: offer.contact.call, whatsapp: offer.contact.whatsapp }
    : contactWaysFor(otherId);
  const given = waysOffered(otherWays);
  const reachable = readerIsOwner && offer.reachOn
    ? given.filter((way) => offer.reachOn!.includes(way))
    : given;
  // What was offered, in words: the item, or the price of a cash offer.
  const offered = offer.item
    ? `the ${offer.item.name}`
    : `$${offer.cashAmount} for the ${wanted}`;
  // Their number, shown once on an accepted offer: the phone where they
  // take calls, else their WhatsApp; and an email, where that is a way.
  const number = reachable.includes('call')
    ? otherWays.phone
    : reachable.includes('whatsapp')
      ? whatsappNumberOf(otherWays)
      : undefined;
  const email = reachable.includes('email') ? otherWays.email : undefined;

  const opener = readerIsOwner
    ? `Hi, I accepted your offer of ${offered} on Swap & Top.`
    : `Hi, you accepted my offer of ${offered} on Swap & Top.`;

  return (
    <div className={styles.offer}>
      {/* The offer first (Hillary, 2026-12-14): what they put forward on
          the left, the money on the right, where it is on every card, so
          offers compare at a glance. */}
      <div className={styles.terms}>
        <span className={styles.itemLine}>
          {/* A cash offer has no item: it says so. */}
          <span className={styles.itemName}>
            {offer.item ? offer.item.name : 'Cash, no swap'}
          </span>
          {offer.item?.condition ? (
            <span className={styles.itemNote}>
              {CONDITION_LABELS[offer.item.condition]}
            </span>
          ) : null}
        </span>
        <span className={styles.cashBlock}>
          {cash.label ? (
            <span className={styles.cashLabel}>{cash.label}</span>
          ) : null}
          <span
            className={[
              styles.cash,
              cash.side === 'has' ? styles.cashHas : '',
              cash.side === 'wants' ? styles.cashWants : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {cash.amount}
          </span>
        </span>
      </div>

      {/* Then who and when, small. */}
      <div className={styles.offerHead}>
        {readerIsOwner ? (
          <span className={styles.who}>
            <SellerIcon kind={otherStore ? 'store' : 'person'} />
            {otherName}
            {other ? <ConfirmedDealsBadge count={other.confirmedDeals} /> : null}
          </span>
        ) : underListing ? (
          // The listing is just above: say only who it went to.
          <span className={styles.who}>
            <SellerIcon kind={otherStore ? 'store' : 'person'} />
            Sent to {otherName}
          </span>
        ) : (
          // Their own offer: say which listing it was for, and link to it.
          <Link href={`/listing/${listing.slug}`} className={styles.forListing}>
            For {otherName}’s “{wanted}”
          </Link>
        )}
        {/* Where it stands, once answered, in place of when it came. */}
        {offer.state === 'pending' ? (
          <span className={styles.sent}>
            {readerIsOwner ? '' : `${OFFER_STATE_LABELS.pending} · `}
            {offer.sentLabel}
          </span>
        ) : (
          <span className={[styles.statePill, STATE_WORD[offer.state]].join(' ')}>
            {OFFER_STATE_LABELS[offer.state]}
          </span>
        )}
      </div>

      {offer.message ? (
        <p
          className={[
            styles.message,
            // Once accepted, one line: the talking happens elsewhere now.
            offer.state === 'accepted' ? styles.messageShort : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          “{offer.message}”
        </p>
      ) : null}

      {offer.state === 'pending' ? (
        <div className={styles.actions}>
          {readerIsOwner ? (
            <>
              <Button
                size="sm"
                loading={working === 'accepted'}
                disabled={working !== null}
                onClick={() => change('accepted')}
              >
                Accept
              </Button>
              <Button
                size="sm"
                variant="secondary"
                loading={working === 'declined'}
                disabled={working !== null}
                onClick={() => change('declined')}
              >
                Decline
              </Button>
            </>
          ) : (
            <>
              <Button
                size="sm"
                variant="secondary"
                loading={working === 'withdrawn'}
                onClick={() => change('withdrawn')}
              >
                Withdraw
              </Button>
            </>
          )}
        </div>
      ) : null}

      {/* Accepted: the introduction (Hillary, 2026-12-14). Their number
          once, large, then every way to reach them in one row of even
          buttons, WhatsApp with a first message ready. */}
      {/* On a light blue panel at the foot of the white card, inset as
          the Wanted card's is: their number, and every way to reach them
          as small icons with their words (Hillary, 2026-12-14). */}
      {offer.state === 'accepted' ? (
        <div className={styles.introduction}>
          {number ? (
            <span className={styles.number}>
              <span className="snt-visually-hidden">{otherName}’s number: </span>
              {number}
            </span>
          ) : email ? (
            <span className={styles.number}>{email}</span>
          ) : (
            <span />
          )}
          {/* Small icons with their words under them, as View, Save and
              Share are on a card. */}
          <span className={styles.reach}>
            {reachable.map((way) => {
              const { label, Icon } = WAY_META[way];
              const away = way === 'whatsapp' || way === 'messenger';
              return (
                <a
                  key={way}
                  href={hrefFor(way, otherWays, way === 'whatsapp' ? opener : undefined)}
                  className={styles.reachButton}
                  aria-label={`${label} ${otherName}`}
                  {...(away ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                >
                  <Icon size={18} />
                  <span className={styles.reachWord}>{label}</span>
                </a>
              );
            })}
            {/* Or straight to a chat in the app (docs/features/chat.md). */}
            <button
              type="button"
              className={styles.reachButton}
              aria-label={`Message ${otherName}`}
              aria-busy={opening || undefined}
              disabled={opening}
              onClick={() => {
                setOpening(true);
                void useChatStore
                  .getState()
                  .open({ offerId: offer.id })
                  .finally(() => setOpening(false));
              }}
            >
              <MessageIcon size={18} />
              <span className={styles.reachWord}>Message</span>
            </button>
          </span>
        </div>
      ) : null}

      {/* A decline the owner can take back, if they change their mind. */}
      {offer.state === 'declined' && readerIsOwner ? (
        <div className={styles.actions}>
          <Button size="sm" variant="secondary" onClick={() => void undo('declined')}>
            Undo decline
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** An offer while it loads: the same card, its lines in bones. */
export function OfferCardSkeleton({
  messageLines = 1,
}: {
  /** How long its message usually runs. */
  messageLines?: number;
}) {
  return (
    <div className={styles.offer} aria-hidden>
      <div className={styles.terms}>
        {/* The item, and its condition under it. */}
        <span className={styles.itemLine}>
          <Bone width={170} height={17} />
          <Bone width={64} height={11} style={{ marginTop: 4 }} />
        </span>
        <Bone width={60} height={20} />
      </div>
      <div className={styles.offerHead}>
        <Bone width={120} height={13} />
        <Bone width={40} height={10} />
      </div>
      <div style={{ margin: '4px 0' }}>
        {Array.from({ length: messageLines }).map((_, i) => (
          <Bone
            key={i}
            width={i === messageLines - 1 ? '60%' : '90%'}
            height={12}
            style={{ marginTop: i ? 7 : 0 }}
          />
        ))}
      </div>
      <div className={styles.actions}>
        <Bone shape="pill" width="100%" height={36} />
        <Bone shape="pill" width="100%" height={36} />
      </div>
    </div>
  );
}
