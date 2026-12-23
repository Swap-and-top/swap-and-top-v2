/**
 * Signing in with Google in a small window of its own (Hillary,
 * 2026-12-23): the page the user is on stays as it is, Google's account
 * chooser opens over it, and once they are in the window closes itself and
 * this page carries on signed in.
 *
 * The small window comes back to /signin/google-done, which notes the
 * account (as every sign in does, so this page's SessionRestore hears of
 * it) and says how it went on the `snt-google` channel, then closes. A
 * channel rather than the window that opened it: Google's pages may cut
 * that link.
 *
 * Where the window cannot open (a blocker), the whole page goes to Google
 * instead and comes back to `next`, as before.
 *
 * Used by the sign in page and the Sign in to continue sheet.
 */

export const GOOGLE_CHANNEL = 'snt-google';

/** What came of it: in; sent off in the page itself; gone wrong; or the
    window shut before the end. */
export type GoogleResult = 'signed-in' | 'redirected' | 'failed' | 'closed';

const WIDTH = 480;
const HEIGHT = 640;

/** The small window, centred on this one; opened at once, while the tap
    still counts, so it is not taken for an unwanted popup. */
function openWindow(): Window | null {
  const left = Math.max(0, window.screenX + (window.outerWidth - WIDTH) / 2);
  const top = Math.max(0, window.screenY + (window.outerHeight - HEIGHT) / 2);
  try {
    return window.open('about:blank', 'snt-google', `popup,width=${WIDTH},height=${HEIGHT},left=${left},top=${top}`);
  } catch {
    return null;
  }
}

export async function startGoogleSignIn(next: string): Promise<GoogleResult> {
  const popup = openWindow();
  const inWindow = Boolean(popup);
  let url: string | undefined;
  try {
    const response = await fetch('/api/auth/sign-in/social', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: 'google',
        callbackURL: inWindow ? '/signin/google-done' : next,
        errorCallbackURL: inWindow ? '/signin/google-done?failed=1' : '/signin?google=failed',
      }),
    });
    const answer = (await response.json().catch(() => ({}))) as { url?: unknown };
    if (response.ok && typeof answer.url === 'string') url = answer.url;
  } catch {
    // Said by the caller.
  }
  if (!url) {
    popup?.close();
    return 'failed';
  }
  if (!popup) {
    window.location.assign(url);
    return 'redirected';
  }
  popup.location.href = url;
  return waitForWindow();
}

/**
 * Until the small window says how it went. Without word, it counts as shut
 * once this page has its focus back and a few seconds pass with nothing.
 */
function waitForWindow(): Promise<GoogleResult> {
  return new Promise((resolve) => {
    const channel = new BroadcastChannel(GOOGLE_CHANNEL);
    let settled = false;
    let quiet: ReturnType<typeof setTimeout> | undefined;
    function finish(result: GoogleResult) {
      if (settled) return;
      settled = true;
      channel.close();
      window.removeEventListener('focus', onFocus);
      if (quiet) clearTimeout(quiet);
      resolve(result);
    }
    channel.onmessage = (event: MessageEvent<{ ok?: boolean }>) => finish(event.data?.ok ? 'signed-in' : 'failed');
    function onFocus() {
      if (quiet) clearTimeout(quiet);
      quiet = setTimeout(() => finish('closed'), 4000);
    }
    window.addEventListener('focus', onFocus);
  });
}
