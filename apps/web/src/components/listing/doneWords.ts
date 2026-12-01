/**
 * What the band across a done listing's card says (CardBand): "Sold on
 * 3 Dec", "Swapped on 3 Dec", "Found on 3 Dec"; just "Sold" until the day
 * is known (a moment after marking it, before the listing reloads).
 */

import type { Listing } from '@snt/core';

const DONE: Record<Listing['type'], string> = {
  sale: 'Sold',
  swap: 'Swapped',
  request: 'Found',
  auction: 'Sold',
};

export function doneWords(listing: Listing): string {
  const word = DONE[listing.type];
  return listing.soldLabel ? `${word} on ${listing.soldLabel}` : word;
}
