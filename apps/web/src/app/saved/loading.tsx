'use client';

/**
 * Loading: Saved. The heading is the page's own; the tabs, which carry
 * counts, as bars; then Saved's rows in bones. Signed out, the page shows the
 * sign in prompt instead, and so does this.
 */

import {
  AppHeader,
  CompactListingRowSkeleton,
  Screen,
  ScreenBody,
  ScreenTitle,
  SignInGate,
  Stack,
  TabsSkeleton,
} from '@snt/ui';
import { SaveStarIcon } from '@snt/ui/icons';
import { ProfileShell } from '@/components/ProfileSide';

export default function Loading() {
  return (
    <Screen>
      <ProfileShell>
      <AppHeader>
        <ScreenTitle icon={<SaveStarIcon size={18} />}>Saved listings</ScreenTitle>
        <TabsSkeleton widths={[40, 76, 54]} />
      </AppHeader>

      <ScreenBody>
        <SignInGate>
          <Stack gap={5}>
            {Array.from({ length: 4 }).map((_, i) => (
              <CompactListingRowSkeleton key={i} />
            ))}
          </Stack>
        </SignInGate>
      </ScreenBody>

    </ProfileShell>
    </Screen>
  );
}
