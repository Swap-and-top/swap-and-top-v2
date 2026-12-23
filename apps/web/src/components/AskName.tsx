'use client';

/**
 * Finish your profile: asks, the first time they are in, for what their
 * way of joining did not give. Phone sign in makes the account with no name
 * and no place; Google gives the name but not the place (Hillary,
 * 2026-12-23). Only the missing boxes show. "Not now" puts it off until the
 * next visit.
 */

import { useId, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { DEFAULT_TOWN, TOWNS, useSessionStore, type Town, type Viewer } from '@snt/core';
import { Button, Dropdown, Field, FieldRow, Sheet, Stack, useCloseSheet } from '@snt/ui';
import { apiSend } from '@/lib/query';
import { setViewerData } from '@/lib/viewer';
import styles from './AccountSheets.module.css';

const TOWN_OPTIONS = TOWNS.map((town) => ({ value: town, label: town }));

export function AskName() {
  const viewer = useSessionStore((state) => state.viewer);
  const [later, setLater] = useState(false);
  if (!viewer || later || viewer.standing === 'banned') return null;
  const needsName = !viewer.displayName;
  const needsPlace = !viewer.location;
  if (!needsName && !needsPlace) return null;
  return (
    <Sheet narrow title="Finish your profile" onClose={() => setLater(true)}>
      {/* The name boxes also when either half is missing (a one word
          Google name), since saving needs both. */}
      <DetailsForm
        viewer={viewer}
        needsName={needsName || !viewer.firstName?.trim() || !viewer.surname?.trim()}
        needsPlace={needsPlace}
      />
    </Sheet>
  );
}

function DetailsForm({
  viewer,
  needsName,
  needsPlace,
}: {
  viewer: Viewer;
  needsName: boolean;
  needsPlace: boolean;
}) {
  const closeSheet = useCloseSheet();
  const townLabel = useId();
  const [firstName, setFirstName] = useState(viewer.firstName ?? '');
  const [surname, setSurname] = useState(viewer.surname ?? '');
  const [area, setArea] = useState('');
  const [town, setTown] = useState<Town>(DEFAULT_TOWN);
  const queryClient = useQueryClient();

  const save = useMutation({
    mutationFn: () =>
      apiSend<Viewer>('/me', 'PATCH', {
        firstName: firstName.trim(),
        surname: surname.trim(),
        ...(needsPlace ? { area: area.trim(), town } : {}),
      }),
    onSuccess: (saved) => {
      // Who they are, as just saved: the session and its query both.
      useSessionStore.setState({ viewer: saved });
      setViewerData(queryClient, saved);
      toast.success('Profile saved');
      closeSheet();
    },
    onError: (error) => toast.error(error.message || 'We could not save it. Try again in a minute.'),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!firstName.trim() || !surname.trim()) {
      toast.error('Enter your first name and surname.');
      return;
    }
    if (needsPlace && !area.trim()) {
      toast.error('Enter your neighbourhood.');
      return;
    }
    save.mutate();
  }

  return (
    <form onSubmit={submit}>
      <Stack gap={4}>
        {needsName ? (
          <>
            <Field
              label="First name"
              autoComplete="given-name"
              placeholder="e.g. Tarisai"
              autoFocus
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
            />
            <Field
              label="Surname"
              autoComplete="family-name"
              placeholder="e.g. Moyo"
              value={surname}
              onChange={(event) => setSurname(event.target.value)}
            />
          </>
        ) : null}
        {needsPlace ? (
          <FieldRow>
            <Field
              label="Neighbourhood"
              placeholder="e.g. Avondale"
              autoFocus={!needsName}
              value={area}
              onChange={(event) => setArea(event.target.value)}
            />
            <div className={styles.field}>
              <span id={townLabel} className={styles.label}>
                City or town
              </span>
              <Dropdown value={town} options={TOWN_OPTIONS} onChange={setTown} labelledBy={townLabel} />
            </div>
          </FieldRow>
        ) : null}
        {/* Side by side from tablet up, Not now first; stacked on a phone,
            Save on top. */}
        <div className={styles.pairButtons}>
          <Button type="submit" size="lg" block loading={save.isPending}>
            Save
          </Button>
          <Button type="button" variant="secondary" size="lg" block onClick={closeSheet}>
            Not now
          </Button>
        </div>
      </Stack>
    </form>
  );
}
