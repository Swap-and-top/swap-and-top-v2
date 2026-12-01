/**
 * CardBand — a strip across the top of a listing's card, inside it, saying
 * where the listing stands: "Sold on 3 Dec", "Swapped on 3 Dec", "Found
 * on 3 Dec". In the pale blue of what is yours, as the status pills are,
 * the card itself at full strength under it. The cards (SaleCard, SwapCard,
 * WantedCard, through ListingCard's `band`) and the opened listing put it
 * first, so it takes the card's rounded top.
 */

import type { ReactNode } from 'react';
import styles from './CardBand.module.css';

export function CardBand({
  children,
  inset = false,
  className,
}: {
  children: ReactNode;
  /** In a card with padding all round (the Wanted card): reaches out over
      that padding to the card's edges. */
  inset?: boolean;
  className?: string;
}) {
  return (
    <div className={[styles.band, inset ? styles.inset : '', className ?? ''].filter(Boolean).join(' ')}>
      {children}
    </div>
  );
}
