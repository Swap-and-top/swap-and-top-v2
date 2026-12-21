import { AppHeader, ButtonLink, EmptyState, Screen, ScreenBody } from '@snt/ui';
import { SearchIcon } from '@snt/ui/icons';

export default function NotFound() {
  return (
    <Screen>
      <AppHeader />
      <ScreenBody>
        <EmptyState
          icon={<SearchIcon size={22} />}
          title="Page not found"
          body="This link may be wrong or out of date"
          action={<ButtonLink href="/">Back to browse</ButtonLink>}
        />
      </ScreenBody>
    </Screen>
  );
}
