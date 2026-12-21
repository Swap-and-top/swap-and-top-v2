import { AppHeader, ButtonLink, EmptyState, Screen, ScreenBody } from '@snt/ui';
import { SearchIcon } from '@snt/ui/icons';

/** A listing that is not there: it has most likely sold or expired. Any
    other page has the general one (app/not-found.tsx). */
export default function ListingNotFound() {
  return (
    <Screen>
      <AppHeader />
      <ScreenBody>
        <EmptyState
          icon={<SearchIcon size={22} />}
          title="Listing not found"
          body="It may have sold or expired"
          action={<ButtonLink href="/">Back to browse</ButtonLink>}
        />
      </ScreenBody>
    </Screen>
  );
}
