'use client';

import { useLayoutEffect, useState } from 'react';
import { usePostDraftStore } from '@snt/core';

/**
 * The posting draft, brought back from the tab's storage once the page is on
 * screen, so a reload keeps what was chosen and typed. True once it is back:
 * until then a page built from the draft shows only its steps, so it never
 * shows the wrong type for a moment.
 */
export function usePostDraftRestored(): boolean {
  // On the server there is no tab storage, so no way to restore: not yet.
  const keeper = usePostDraftStore.persist as typeof usePostDraftStore.persist | undefined;
  const [restored, setRestored] = useState(() => keeper?.hasHydrated() ?? false);
  useLayoutEffect(() => {
    if (restored) return;
    // The tab's storage answers at once, so the draft is back before paint.
    void usePostDraftStore.persist?.rehydrate();
    setRestored(true);
  }, [restored]);
  return restored;
}
