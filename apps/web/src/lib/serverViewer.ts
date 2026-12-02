/**
 * Who is signed in, read on the server from the request's sign in cookie,
 * so every page is drawn for them from the start (the root layout seeds the
 * session with it; SessionSeedContext in @snt/core). Once per request.
 */

import { cache } from 'react';
import { cookies } from 'next/headers';
import type { Viewer } from '@snt/core';
import { viewerForCookie } from '@snt/api/me';

export const serverViewer = cache(async (): Promise<{ authUserId: string; viewer: Viewer } | null> => {
  const jar = await cookies();
  // A guest sends no sign in cookie: nothing to ask.
  if (!jar.getAll().some((cookie) => cookie.name.includes('session_token'))) return null;
  try {
    return (await viewerForCookie(jar.toString())) as { authUserId: string; viewer: Viewer } | null;
  } catch (error) {
    console.warn('Reading the sign in on the server failed; the browser will ask.', error);
    return null;
  }
});
