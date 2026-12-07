'use client';

/**
 * ListEnd: what shows under a list that comes a page at a time (the feed,
 * search results) while its next page is asked for. A blue loading circle
 * while it comes; if it does not come (no connection, or past the time
 * limit), a line saying so and Try again, in the circle's place, so the
 * list never just stops with nothing said (Hillary, 2026-12-07).
 */

import { Button, Spinner } from '@snt/ui';
import { ApiError, isSlow } from '@/lib/query';
import styles from './ListEnd.module.css';

export function ListEnd({
  loading,
  failed,
  error,
  onRetry,
}: {
  loading: boolean;
  failed: boolean;
  error: unknown;
  onRetry: () => void;
}) {
  if (loading) {
    return (
      <div className={styles.end}>
        <Spinner size={28} label="Loading more listings" />
      </div>
    );
  }
  if (!failed) return null;
  // The API's own words where it answered; else the connection.
  const message =
    error instanceof ApiError && (error.status !== undefined || isSlow(error))
      ? error.message
      : 'We could not load more listings. Check your connection and try again.';
  return (
    <div className={[styles.end, styles.failed].join(' ')} role="alert">
      <p className={styles.message}>{message}</p>
      <Button variant="secondary" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
