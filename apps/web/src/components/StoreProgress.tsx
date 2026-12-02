/**
 * How much of a store's details are filled in, for its owner on the store's
 * own page: a percentage with a bar, what is still missing, why it helps,
 * and the way to Edit store details. As setup guides and profile strength
 * meters elsewhere do it. Gone once everything is in.
 *
 * Six things count: the name, where it is and what it sells (all there from
 * the day it opens), then the logo, a few words about it and its opening
 * hours. The phone number does not: left empty, the owner's own is used.
 */

import Link from 'next/link';
import { ButtonLink } from '@snt/ui';
import { CheckIcon, PlusIcon } from '@snt/ui/icons';
import styles from './StoreProgress.module.css';

export function StoreProgress({
  name,
  slug,
  logo,
  description,
  openingHours,
  hasCategories,
}: {
  name: string;
  slug: string;
  logo?: string;
  description: string;
  openingHours: string;
  hasCategories: boolean;
}) {
  const parts = [
    { label: 'Store name', box: 'store-name', done: true },
    { label: 'Store location', box: 'store-area', done: true },
    { label: 'Stock type', box: 'store-sells', done: hasCategories, words: 'a stock type' },
    { label: 'Logo', box: 'store-logo', done: Boolean(logo), words: 'a logo' },
    { label: 'About store', box: 'store-about', done: description.trim() !== '', words: 'a description' },
    { label: 'Opening hours', box: 'store-hours', done: openingHours.trim() !== '', words: 'opening hours' },
  ];
  // What is still to add first, with a plus, then what is in, with a tick.
  // Each one opens Edit store details at its own box.
  const ordered = [...parts.filter((part) => !part.done), ...parts.filter((part) => part.done)];
  const missing = parts.filter((part) => !part.done);
  if (missing.length === 0) return null;
  // The line names only what is still missing: "a logo and opening hours".
  const gaps = missing.map((part) => part.words ?? part.label);
  const gapWords = gaps.length > 1 ? `${gaps.slice(0, -1).join(', ')} and ${gaps[gaps.length - 1]}` : gaps[0];
  const percent = Math.round(((parts.length - missing.length) / parts.length) * 100);

  return (
    <section className={styles.card} aria-label="Store profile">
      <div className={styles.head}>
        <span className={styles.title}>Finish setting up {name}</span>
        <span className={styles.percent}>{percent}% done</span>
      </div>
      <div className={styles.bar} role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <span className={styles.fill} style={{ width: `${percent}%` }} />
      </div>
      <p className={styles.why}>
        Buyers rarely message stores without {gapWords}.
      </p>
      <ul className={styles.pills}>
        {ordered.map((part) => (
          <li key={part.box}>
            <Link
              href={`/store/${slug}/edit#${part.box}`}
              className={[styles.pill, part.done ? styles.done : ''].filter(Boolean).join(' ')}
              aria-label={`${part.label}, ${part.done ? 'done' : 'still to add'}`}
            >
              {part.done ? <CheckIcon size={12} aria-hidden /> : <PlusIcon size={12} aria-hidden />}
              {part.label}
            </Link>
          </li>
        ))}
      </ul>
      <ButtonLink href={`/store/${slug}/edit`} size="md" block>
        Finish store details
      </ButtonLink>
    </section>
  );
}
