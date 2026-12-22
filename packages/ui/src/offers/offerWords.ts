/**
 * How an offer is put into words, in one place, so the form, the cards and
 * the lists all say it the same way.
 */

import type {
  Offer,
  OfferableListing,
  OfferCashFrom,
  OfferState,
} from '@snt/core';

/** A plain request: the offer's cash is a price. */
export function isPriceOffer(listing: OfferableListing): boolean {
  return listing.type === 'request';
}

/**
 * What the listing asks for, for the top of the offer form: the item wanted,
 * and the terms in a line under it — the budget, or what they have and who
 * adds cash.
 */
export function askParts(listing: OfferableListing): {
  item: string;
  terms: string;
} {
  // A sale: what is for sale, at its price, and whether it takes swaps.
  if (listing.type === 'sale') {
    return {
      item: listing.item.name,
      terms: listing.acceptsSwaps
        ? `$${listing.price} · swaps accepted`
        : `$${listing.price}`,
    };
  }
  if (listing.type === 'swap') {
    const upTo = listing.cashUpTo ? ' up to' : '';
    const cash = listing.cashAmount
      ? listing.cashDirection === 'i-add'
        ? `They add${upTo} $${listing.cashAmount}`
        : `You add $${listing.cashAmount}`
      : 'Straight swap';
    return { item: listing.wants.name, terms: `Has ${listing.has.name} · ${cash}` };
  }
  return {
    item: listing.wants.name,
    terms: `Budget up to $${listing.budget}`,
  };
}

/** The cash field on the form: its label, who the cash comes from, a start. */
export function cashSetup(listing: OfferableListing): {
  label: string;
  /** Shown after the label, as "(optional)" is everywhere on the form. */
  optional?: boolean;
  from: OfferCashFrom;
  amount: string;
} {
  // A swap towards something for sale: you add cash to your item, if it is
  // worth less. Nothing on top is fine too.
  if (listing.type === 'sale') {
    return { label: 'Cash you add', optional: true, from: 'offerer', amount: '' };
  }
  if (listing.type === 'request') {
    return { label: 'Your price', from: 'owner', amount: String(listing.budget) };
  }
  if (listing.cashDirection === 'i-add') {
    return {
      label: 'Cash they add',
      from: 'owner',
      amount: String(listing.cashAmount ?? ''),
    };
  }
  return {
    label: 'Cash you add',
    optional: listing.cashDirection === 'straight',
    from: 'offerer',
    amount: listing.cashAmount ? String(listing.cashAmount) : '',
  };
}

/**
 * An offer's cash, worded for whoever is reading it: "you" is the reader.
 * `side` says which side's colour it takes — blue when the cash comes with
 * what the owner has, green when it comes with what they are looking for.
 */
export function cashLine(
  offer: Offer,
  listing: OfferableListing,
  readerIsOwner: boolean,
): {
  text: string;
  /** The words before the amount ("for", "plus", "they add"), and the
      amount itself, for a card that sets them on two lines. No label for a
      straight swap: the amount is then the words. */
  label?: string;
  amount: string;
  side: 'has' | 'wants' | null;
} {
  const amount = `$${offer.cashAmount}`;
  // The label joins the item on the left to the amount, so the card reads
  // as one line: "iPhone 12 Pro for $280", "iPhone 12 Pro plus $50",
  // "Cash offer $250" (Hillary, 2026-12-22).
  // A cash offer: the left says "Cash offer"; the amount alone.
  if (!offer.item) {
    return { text: `Cash offer ${amount}`, amount, side: 'wants' };
  }
  // On a Wanted listing: the item, sold to them for this.
  if (isPriceOffer(listing)) {
    return { text: `for ${amount}`, label: 'for', amount, side: 'wants' };
  }
  if (offer.cashFrom === 'none' || offer.cashAmount === 0) {
    return { text: 'Straight swap', amount: 'Straight swap', side: null };
  }
  const ownerPays = offer.cashFrom === 'owner';
  const youPay = ownerPays === readerIsOwner;
  // Cash from the reader: "plus" on their own offer, "you add" to an owner
  // who pays; cash from the other side: "they add".
  const label = youPay ? (readerIsOwner ? 'you add' : 'plus') : 'they add';
  return {
    text: `${label} ${amount}`,
    label,
    amount,
    side: ownerPays ? 'has' : 'wants',
  };
}

export const OFFER_STATE_LABELS: Record<OfferState, string> = {
  pending: 'Waiting for a reply',
  accepted: 'Accepted',
  declined: 'Declined',
  withdrawn: 'Withdrawn',
};
