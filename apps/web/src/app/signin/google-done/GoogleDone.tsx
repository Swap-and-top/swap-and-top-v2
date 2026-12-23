'use client';

/**
 * The small Google window's last stop: notes the account now signed in, so
 * the page that opened it hears (as for any sign in), says how it went on
 * the `snt-google` channel, and closes. Should it not close (opened some
 * other way), it says so, with a button on.
 */

import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ButtonLink, GOOGLE_CHANNEL, Spinner } from '@snt/ui';
import { noteGoogleSignIn } from '@/lib/account';
import styles from './GoogleDone.module.css';

export function GoogleDone({ failed }: { failed: boolean }) {
  const signedIn = useQuery({
    queryKey: ['google-done'],
    queryFn: noteGoogleSignIn,
    enabled: !failed,
    retry: 1,
    gcTime: 0,
  });
  const ok = !failed && signedIn.data === true;
  const settled = failed || signedIn.isSuccess || signedIn.isError;

  // Not loading: telling the other page, and closing this window.
  useEffect(() => {
    if (!settled) return;
    try {
      const channel = new BroadcastChannel(GOOGLE_CHANNEL);
      channel.postMessage({ ok });
      channel.close();
    } catch {
      // The other page still hears of the sign in itself.
    }
    window.close();
  }, [settled, ok]);

  return (
    <main className={styles.page}>
      {!settled ? (
        <Spinner />
      ) : (
        <>
          <p className={styles.line}>{ok ? 'You are signed in' : 'Google sign in did not work'}</p>
          <ButtonLink href={ok ? '/' : '/signin'} variant="primary">
            {ok ? 'Continue' : 'Back to sign in'}
          </ButtonLink>
        </>
      )}
    </main>
  );
}
