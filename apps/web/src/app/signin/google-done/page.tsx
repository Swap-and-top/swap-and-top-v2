/**
 * Where the small Google window comes back to (@snt/ui auth/google.ts). See
 * GoogleDone.
 */

import { GoogleDone } from './GoogleDone';

export const metadata = { title: 'Signing in · Swap & Top' };

export default async function GoogleDoneRoute({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { failed } = await searchParams;
  return <GoogleDone failed={failed === '1'} />;
}
