/**
 * Every call to the API has a time limit, so a loading circle never turns
 * for ever on a weak connection (Hillary, 2026-12-07). Past it, the call is
 * given up and treated as the server not being reached: a page shows its
 * Try again, a button stops and says so.
 *
 * A change given up may still have been made on the server (a listing
 * posted, an offer sent), so its message never says it failed: it asks
 * the user to check before trying again, and the app reads its data again
 * so the screen shows whether it went through (lib/query.tsx).
 */

/** For anything but a photo: 20 seconds. */
export const TIME_LIMIT = 20_000;

/** A photo going up on a slow connection takes longer: a minute and a half. */
export const UPLOAD_TIME_LIMIT = 90_000;

/** What a page or list says when loading took too long. */
export const TOO_LONG_LOAD = 'That took too long. Check your connection and try again.';

/** What a button says when a change took too long: it may have gone through. */
export const TOO_LONG_SEND =
  'That took too long, so it may not have gone through. Check your connection, then check before you try again.';

/**
 * `fetch` within a time limit, its answer read too (as JSON, when it is).
 * `response` is null when the server could not be reached or the limit
 * passed, and `slow` says it was the limit.
 */
export async function fetchWithin<B = unknown>(
  url: string,
  init: RequestInit = {},
  limit: number = TIME_LIMIT,
): Promise<{ response: Response | null; body: B | undefined; slow: boolean }> {
  const signal = AbortSignal.timeout(limit);
  try {
    const response = await fetch(url, { ...init, signal });
    const body = (await response.json().catch((error: unknown) => {
      // The limit passed while the answer was still coming.
      if (signal.aborted) throw error;
      return undefined;
    })) as B | undefined;
    return { response, body, slow: false };
  } catch {
    return { response: null, body: undefined, slow: signal.aborted };
  }
}
