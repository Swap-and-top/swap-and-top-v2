/**
 * ListRow, ListGroup and ConsoleEntryRow.
 *
 * A row is a link, or with `onClick` and no `href` a button, for one that
 * opens a sheet or does something (Settings' rows).
 */

import Link from 'next/link';
import type { ReactNode } from 'react';
import { ChevronRightIcon } from '../icons';
import styles from './ListRow.module.css';

/** Rounded container that clips its rows and draws the rules between them. */
export function ListGroup({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={[styles.group, className ?? ''].filter(Boolean).join(' ')}>
      {children}
    </div>
  );
}

export function ListRow({
  href,
  onClick,
  icon,
  label,
  value,
  valueStrong = false,
  badge,
  chevron = true,
  danger = false,
}: {
  href?: string;
  /** In place of `href`: a button that does this. */
  onClick?: () => void;
  icon?: ReactNode;
  label: string;
  /** Right-aligned secondary text, e.g. a count. */
  value?: string;
  /** Renders the value in ink rather than grey, for something meaningful. */
  valueStrong?: boolean;
  /** A count bubble, e.g. deals awaiting confirmation. */
  badge?: ReactNode;
  chevron?: boolean;
  /** Its words and icon in red, for something that cannot be undone. */
  danger?: boolean;
}) {
  const className = [styles.row, danger ? styles.danger : ''].filter(Boolean).join(' ');
  const inner = (
    <>
      {icon ? <span className={styles.icon}>{icon}</span> : null}
      <span className={styles.label}>{label}</span>
      {value ? (
        <span
          className={[styles.value, valueStrong ? styles.valueStrong : '']
            .filter(Boolean)
            .join(' ')}
        >
          {value}
        </span>
      ) : null}
      {badge}
      {chevron ? (
        <span className={styles.chevron}>
          <ChevronRightIcon size={17} />
        </span>
      ) : null}
    </>
  );
  return href !== undefined ? (
    <Link href={href} className={className}>
      {inner}
    </Link>
  ) : (
    <button type="button" className={className} onClick={onClick}>
      {inner}
    </button>
  );
}

/** The dark row that takes a store into the console. */
export function ConsoleEntryRow({
  href,
  icon,
  title,
  subtitle,
}: {
  href: string;
  icon: ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <Link href={href} className={styles.dark}>
      <span className={styles.icon}>{icon}</span>
      <span className={styles.label}>
        <span className={styles.darkTitle}>{title}</span>
        <span className={styles.darkSubtitle}>{subtitle}</span>
      </span>
      <span className={styles.chevron}>
        <ChevronRightIcon size={17} />
      </span>
    </Link>
  );
}
