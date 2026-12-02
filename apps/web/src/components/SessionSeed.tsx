'use client';

/**
 * Hands the page the sign in the server read for this request (see
 * lib/serverViewer.ts), so everything is drawn for that person, or for a
 * guest, from the first paint, with no switch once the browser checks.
 * Once the page is up, the browser's session store takes it over and keeps
 * it from then on (SessionRestore); the browser's note of who is signed in
 * is set to agree with the server.
 */

import { useState, type ReactNode } from 'react';
import { SessionSeedContext, seedSession, type SessionSeed, type Viewer } from '@snt/core';
import { ACCOUNT_KEY } from '@/lib/account';

export function SessionSeedProvider({
  found,
  children,
}: {
  found: { authUserId: string; viewer: Viewer } | null;
  children: ReactNode;
}) {
  const [seed] = useState<SessionSeed>(() => ({
    signedIn: Boolean(found),
    viewer: found?.viewer ?? null,
    restored: true,
  }));

  // In the browser, before anything inside is drawn: the store, and the
  // browser's note of who is signed in, start from what the server found.
  // Once (seedSession keeps to that); the store keeps it up to date after.
  if (typeof window !== 'undefined') {
    seedOnce(seed, found?.authUserId);
  }

  if (!SessionSeedContext) return children;
  return <SessionSeedContext.Provider value={seed}>{children}</SessionSeedContext.Provider>;
}

let noted = false;
function seedOnce(seed: SessionSeed, authUserId: string | undefined) {
  if (!noted) {
    noted = true;
    try {
      if (authUserId) localStorage.setItem(ACCOUNT_KEY, authUserId);
      else localStorage.removeItem(ACCOUNT_KEY);
    } catch {
      // No storage: the store still has it.
    }
  }
  seedSession(seed);
}
