'use client';

/**
 * Loading from the API with TanStack Query: one client for the app
 * (QueryProvider, in the root layout), and `apiGet` / `apiSend` to use as a
 * query's or a mutation's function. They throw an `ApiError` with the API's
 * own message, so every page shows loading, a problem and the data the same
 * way, keeps what it loaded (the cache), and tries again by itself when the
 * server could not be reached, but not when the answer was a plain no
 * (not allowed, not there, something wrong with what was sent).
 *
 * `QueryProblem` is the one way a page says it could not load, with
 * Try again. A query with `meta: { toast: true }` says so in a toast
 * instead, for one shared by several screens (the Store console's stock);
 * `meta: { onError }` is called once a query has given up.
 */

import { MutationCache, MutationObserver, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Button, Panel, Stack } from '@snt/ui';
import { apiAsViewer } from './account';
import { fetchWithin, TOO_LONG_LOAD, TOO_LONG_SEND } from './timeLimit';
import styles from './query.module.css';

export class ApiError extends Error {
  /** The HTTP status; none when the server could not be reached. */
  status?: number;
  code?: string;

  constructor(message: string, status?: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** For a query: the data, or an ApiError with the API's message. */
export async function apiGet<T>(path: string): Promise<T> {
  const { data, error, status, code } = await apiAsViewer<T>(path, { method: 'GET' });
  if (error !== undefined || data === undefined) throw new ApiError(error ?? 'Nothing came back.', status, code);
  return data;
}

/** For a query of something public, needing no sign in (a store's page). */
export async function publicGet<T>(path: string): Promise<T> {
  const { response, body, slow } = await fetchWithin<T & { error?: string }>(`/api${path}`);
  if (slow) throw new ApiError(TOO_LONG_LOAD, undefined, 'slow');
  if (!response?.ok || body === undefined) {
    throw new ApiError(body?.error ?? 'Something went wrong. Try again in a minute.', response?.status);
  }
  return body;
}

/** For a mutation needing no sign in (signing up, the email code). */
export async function publicSend<T = unknown>(path: string, body: unknown): Promise<T> {
  const { response, body: answer, slow } = await fetchWithin<T & { error?: string }>(`/api${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (slow) throw new ApiError(TOO_LONG_SEND, undefined, 'slow');
  if (!response?.ok) {
    throw new ApiError(answer?.error ?? 'Something went wrong. Try again in a minute.', response?.status);
  }
  return answer as T;
}

/** For a mutation: the same, for a change. */
export async function apiSend<T = unknown>(
  path: string,
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  body?: unknown,
): Promise<T> {
  const { data, error, status, code } = await apiAsViewer<T>(path, { method, body });
  if (error !== undefined) throw new ApiError(error, status, code);
  return data as T;
}

/** A plain no from the API: asking again would get the same answer. */
const isFinal = (error: unknown) =>
  error instanceof ApiError &&
  // Past the time limit (lib/timeLimit.ts): said at once, with Try again,
  // rather than waited out twice more.
  (isSlow(error) || (error.status !== undefined && error.status < 500));

/** Given up at the time limit (lib/timeLimit.ts). */
export const isSlow = (error: unknown) => error instanceof ApiError && error.code === 'slow';

function newClient() {
  const client: QueryClient = new QueryClient({
    mutationCache: new MutationCache({
      // A change given up at the time limit may still have been made: read
      // what is on screen again, so it shows whether it went through. The
      // button says so itself, with the error's own message.
      onError: (error) => {
        if (isSlow(error)) void client.invalidateQueries();
      },
    }),
    queryCache: new QueryCache({
      // Once a query has given up (its retries done).
      onError: (error, query) => {
        if (query.meta?.toast) toast.error(error.message);
        const onError = query.meta?.onError;
        if (typeof onError === 'function') onError(error);
      },
    }),
    defaultOptions: {
      queries: {
        // Shown at once from what was loaded before, and checked again each
        // time a page opens, so what was just added is never missing.
        staleTime: 0,
        // Twice more, a little apart, unless the answer was a plain no.
        retry: (count, error) => !isFinal(error) && count < 2,
        refetchOnWindowFocus: true,
      },
      mutations: { retry: false },
    },
  });
  return client;
}

/** The app's one client, for changes made outside a page (`runMutation`). */
let appClient: QueryClient | null = null;

export function QueryProvider({ children }: { children: ReactNode }) {
  // One client for the life of the page. Kept for `runMutation` from the
  // one React holds (in development it may make two and keep one).
  const [client] = useState(newClient);
  appClient = client;
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

/** Could not load: the API's message, and Try again. */
export function QueryProblem({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const message =
    error instanceof ApiError && (error.status !== undefined || isSlow(error))
      ? error.message
      : 'We could not reach Swap & Top. Check your connection and try again.';
  return (
    <Panel padded>
      <Stack gap={5}>
        <p className={styles.message}>{message}</p>
        <Button variant="secondary" block onClick={onRetry}>
          Try again
        </Button>
      </Stack>
    </Panel>
  );
}

/**
 * A change saved from outside a page, as a mutation of the app's client: the
 * shared stores in `@snt/core` (offers, deal checks, saved listings,
 * notifications, boosts) keep showing their change at once, and save it
 * through here (lib/accountData.ts). Before the client exists it simply runs.
 */
export function runMutation<T>(mutationFn: () => Promise<T>): Promise<T> {
  if (!appClient) return mutationFn();
  return new MutationObserver<T, Error, void>(appClient, { mutationFn }).mutate();
}

/** Reads what is theirs again (the account query SessionRestore runs), once
    a change to it is saved. */
export function refreshAccount(): void {
  void appClient?.invalidateQueries({
    predicate: (query) => query.queryKey[0] === 'viewer' && query.queryKey[2] === 'account',
  });
}
