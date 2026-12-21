'use client';

/**
 * What a user sees when a page breaks: a plain apology and two ways on,
 * under the usual header, never the browser's own error text. A break in
 * the frame around every page has its own (global-error.tsx).
 */

import { useEffect } from 'react';
import { AppHeader, Button, ButtonLink, EmptyState, Screen, ScreenBody } from '@snt/ui';
import { AlertIcon } from '@snt/ui/icons';

export default function PageError({ error }: { error: Error & { digest?: string } }) {
  // Not loading anything: the error goes to the console for us to find.
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Screen>
      <AppHeader />
      <ScreenBody>
        <EmptyState
          icon={<AlertIcon size={22} />}
          title="Something went wrong"
          body="This page did not load"
          action={
            <>
              {/* Loads the page afresh. Next's own reset only redraws it in
                  the browser from what the server already sent, so a page
                  that broke on the server showed the same error again and
                  Try again seemed to do nothing (Hillary, 2026-12-10). */}
              <Button onClick={() => window.location.reload()}>Try again</Button>
              <ButtonLink href="/" variant="secondary">
                Back to browse
              </ButtonLink>
            </>
          }
        />
      </ScreenBody>
    </Screen>
  );
}
