/**
 * Browse, the feed. Built on the server for the type and category the
 * address names, e.g. `/?type=wanted&category=phones`, so a reload opens
 * straight on that view, never on All first. Each filter's first page is
 * kept for a minute (feedStart), so this reads no database on most visits;
 * a new listing shows within a minute. The rest come as the person scrolls.
 */

import { BrowseFeed } from './BrowseFeed';
import { parseFeedFilterParams } from '@/components/feedFilterParams';
import { slowDown } from '@/components/slowDown';
import { feedStart } from '@/lib/listings';

/** On Vercel, near the database (see app/api/[[...route]]/route.ts). */
export const preferredRegion = 'dub1';

export default async function BrowsePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await slowDown();
  const initial = parseFeedFilterParams(await searchParams);
  const first = await feedStart(initial);
  return <BrowseFeed initial={initial} first={first} />;
}
