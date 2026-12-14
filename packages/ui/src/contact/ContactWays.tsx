'use client';

/**
 * The ways to reach someone: WhatsApp, a call, email, Messenger.
 *
 * Shared by the contact sheet on a listing, where each way is revealed on a
 * tap, and the introduction on an accepted offer, where they are shown at
 * once. The same rows, icons and colours in both, so a way looks the same
 * wherever it is offered.
 */

import type { ComponentType } from 'react';
import {
  whatsappNumberOf,
  type ContactWay,
  type ContactWays,
} from '@snt/core';
import { MailIcon, MessengerIcon, PhoneIcon, WhatsAppIcon } from '../icons';
import styles from './ContactWays.module.css';

export const WAY_META: Record<
  ContactWay,
  {
    label: string;
    /** What a tap does, before anything is revealed. */
    does: string;
    Icon: ComponentType<{ size?: number; weight?: number }>;
  }
> = {
  call: { label: 'Call', does: 'Reveal number', Icon: PhoneIcon },
  whatsapp: { label: 'WhatsApp', does: 'Reveal number', Icon: WhatsAppIcon },
  email: { label: 'Email', does: 'Reveal address', Icon: MailIcon },
  messenger: { label: 'Messenger', does: 'Reveal username', Icon: MessengerIcon },
};

/** The order ways are always listed in: WhatsApp first, as most people here
    reach for it, then calls, email and Messenger. */
export const WAY_ORDER: ContactWay[] = ['whatsapp', 'call', 'email', 'messenger'];

/** The ways someone has given, in that order. */
export function waysOffered(ways: ContactWays): ContactWay[] {
  return WAY_ORDER.filter((way) => {
    if (way === 'whatsapp') return ways.whatsapp;
    if (way === 'call') return ways.call;
    if (way === 'email') return Boolean(ways.email);
    return Boolean(ways.messenger);
  });
}

/** The number as links need it, with the country code: "077 123 4567" and
    "+263 77 123 4567" both become 263771234567. */
const digitsOf = (phone: string) => {
  const digits = phone.replace(/\D/g, '');
  return digits.startsWith('0') ? `263${digits.slice(1)}` : digits;
};

/** Where a way goes. WhatsApp can carry a first message, ready to send. */
export function hrefFor(way: ContactWay, ways: ContactWays, message?: string): string {
  switch (way) {
    case 'call':
      return `tel:+${digitsOf(ways.phone)}`;
    case 'whatsapp': {
      const base = `https://wa.me/${digitsOf(whatsappNumberOf(ways))}`;
      return message ? `${base}?text=${encodeURIComponent(message)}` : base;
    }
    case 'email':
      return `mailto:${ways.email}`;
    default:
      return ways.messenger ?? '';
  }
}

/** The name at the end of a Messenger link: m.me/kopje.example → kopje.example. */
function messengerName(link?: string): string | undefined {
  if (!link) return undefined;
  return link.replace(/\/+$/, '').split('/').pop();
}

/** What a way shows once revealed: its number, address or username. */
function detailOf(way: ContactWay, ways: ContactWays): string | undefined {
  if (way === 'email') return ways.email;
  if (way === 'whatsapp') return whatsappNumberOf(ways);
  if (way === 'messenger') return messengerName(ways.messenger);
  return ways.phone;
}

/** WhatsApp and Messenger open elsewhere; a call and an email are shown. */
const opensElsewhere = (way: ContactWay) =>
  way === 'whatsapp' || way === 'messenger';

/**
 * One way. Until it is revealed it says what a tap does; after, it shows its
 * own number or address, and is a link straight to it, with "Open chat" for
 * WhatsApp and Messenger.
 */
export function ContactWayRow({
  way,
  ways,
  revealed,
  onUse,
  message,
}: {
  way: ContactWay;
  ways: ContactWays;
  revealed: boolean;
  /** A tap on a way not yet revealed. */
  onUse?: () => void;
  /** A first WhatsApp message, ready to send. */
  message?: string;
}) {
  const { label, does, Icon } = WAY_META[way];

  const head = (
    <>
      <span className={styles.rowIcon}>
        <Icon size={18} />
      </span>
      <span className={styles.rowLabel}>{label}</span>
    </>
  );
  const className = [styles.row, styles[way]].join(' ');

  if (!revealed) {
    return (
      <button type="button" className={className} onClick={onUse}>
        {head}
        <span className={styles.rowDoes}>{does}</span>
      </button>
    );
  }

  if (opensElsewhere(way)) {
    return (
      <div className={className}>
        {head}
        <span className={styles.rowDetail}>{detailOf(way, ways)}</span>
        <a
          href={hrefFor(way, ways, message)}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.openChat}
        >
          Open chat
        </a>
      </div>
    );
  }

  // A call or an email: the whole row rings or writes.
  return (
    <a href={hrefFor(way, ways)} className={className}>
      {head}
      <span className={styles.rowDetail}>{detailOf(way, ways)}</span>
    </a>
  );
}

/**
 * One way, revealed, as a small tile: its icon, its name over its number or
 * address, and the whole tile a link to it. For the introduction on an
 * accepted offer, where several sit side by side in little room.
 */
function ContactWayTile({
  way,
  ways,
  message,
}: {
  way: ContactWay;
  ways: ContactWays;
  message?: string;
}) {
  const { label, Icon } = WAY_META[way];
  const elsewhere = opensElsewhere(way);
  return (
    <a
      href={hrefFor(way, ways, elsewhere ? message : undefined)}
      {...(elsewhere ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className={[styles.tile, styles[way]].join(' ')}
    >
      <span className={styles.tileIcon}>
        <Icon size={16} />
      </span>
      <span className={styles.tileText}>
        <span className={styles.tileLabel}>{label}</span>
        <span className={styles.tileDetail}>
          {/* An address may break after its @ when the tile is narrow. */}
          {way === 'email' && ways.email?.includes('@') ? (
            <>
              {ways.email.split('@')[0]}@<wbr />
              {ways.email.split('@').slice(1).join('@')}
            </>
          ) : (
            detailOf(way, ways)
          )}
        </span>
      </span>
    </a>
  );
}

/** Several ways, as a list of rows; or, `compact`, as small tiles side by
    side (all revealed), stacking on a phone. */
export function ContactWayList({
  ways,
  only,
  revealed,
  onUse,
  message,
  compact = false,
}: {
  ways: ContactWays;
  /** The ways to list, in order; all the ones given, by default. */
  only?: ContactWay[];
  /** Which are revealed: all of them, or those named. */
  revealed: true | ContactWay[];
  onUse?: (way: ContactWay) => void;
  message?: string;
  compact?: boolean;
}) {
  const listed = only ?? waysOffered(ways);
  if (compact) {
    // On a phone only WhatsApp and a call share a row, when both are there:
    // their numbers are short. An email or a Messenger name may be long, so
    // those, and a number on its own, take the whole width.
    const paired = listed.includes('whatsapp') && listed.includes('call');
    return (
      <ul className={styles.tiles}>
        {listed.map((way) => (
          <li
            key={way}
            className={
              paired && (way === 'whatsapp' || way === 'call')
                ? undefined
                : styles.tileWide
            }
          >
            <ContactWayTile way={way} ways={ways} message={message} />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className={styles.list}>
      {listed.map((way) => (
        <li key={way}>
          <ContactWayRow
            way={way}
            ways={ways}
            revealed={revealed === true || revealed.includes(way)}
            onUse={onUse ? () => onUse(way) : undefined}
            message={message}
          />
        </li>
      ))}
    </ul>
  );
}
