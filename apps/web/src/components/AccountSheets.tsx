'use client';

/**
 * AccountSheets: each thing a user can change about their account, one at
 * a time, in a sheet of its own (Hillary, 2026-12-22, as other apps do it).
 * My profile opens Edit profile, with their photo (cropped round in our
 * own frame, then saved at once); its settings rows open the rest: phone,
 * email, password, and Delete account.
 *
 * A new email only counts once the code sent to it is entered; until then
 * the old one stays. A password that is already set is changed only with
 * the current one.
 */

import { useId, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Avatar, Button, Dropdown, Field, FieldRow, Sheet, Stack, useCloseSheet } from '@snt/ui';
import { DEFAULT_TOWN, TOWNS, useSessionStore, viewerName, type Town, type Viewer } from '@snt/core';
import { PencilIcon } from '@snt/ui/icons';
import { PhoneForm } from '@/components/VerifyPhone';
import { checkPhoto, PhotoCrop, type PhotoCropHandle } from '@/components/PhotoCrop';
import { changeEmail, requestEmailChange } from '@/lib/account';
import { uploadProfilePhoto } from '@/lib/photos';
import { apiSend } from '@/lib/query';
import { refreshViewer, setViewerData } from '@/lib/viewer';
import styles from './AccountSheets.module.css';

const TOWN_OPTIONS = TOWNS.map((town) => ({ value: town, label: town }));

/** "Mbare, Harare" → ["Mbare", "Harare"]; a town not on our list, the first. */
function placeOf(location: string | undefined): [string, Town] {
  if (!location) return ['', DEFAULT_TOWN];
  const comma = location.lastIndexOf(',');
  const area = comma < 0 ? location : location.slice(0, comma);
  const town = comma < 0 ? '' : location.slice(comma + 1).trim();
  return [area.trim(), (TOWNS as readonly string[]).includes(town) ? (town as Town) : DEFAULT_TOWN];
}

/** Edit profile: their photo, first name, surname, neighbourhood and town.
    A photo chosen is cropped in the same sheet, the form kept under it. */
export function EditProfileSheet({ viewer, onClose }: { viewer: Viewer; onClose: () => void }) {
  const [picked, setPicked] = useState<Picked | null>(null);
  return (
    <Sheet narrow title={picked ? 'Crop photo' : 'Edit profile'} onClose={onClose}>
      {picked ? <CropStep picked={picked} onDone={() => setPicked(null)} /> : null}
      <div hidden={picked !== null}>
        <DetailsForm viewer={viewer} onPicked={setPicked} />
      </div>
    </Sheet>
  );
}

function DetailsForm({ viewer, onPicked }: { viewer: Viewer; onPicked: (picked: Picked) => void }) {
  const close = useCloseSheet();
  const queryClient = useQueryClient();
  const townLabel = useId();
  const [placeArea, placeTown] = placeOf(viewer.location);
  const [firstName, setFirstName] = useState(viewer.firstName ?? '');
  const [surname, setSurname] = useState(viewer.surname ?? '');
  const [area, setArea] = useState(placeArea);
  const [town, setTown] = useState<Town>(placeTown);

  const save = useMutation({
    mutationFn: () =>
      apiSend<Viewer>('/me', 'PATCH', {
        firstName: firstName.trim(),
        surname: surname.trim(),
        ...(area.trim() ? { area: area.trim(), town } : {}),
      }),
    onSuccess: (saved) => {
      // Who they are, as just saved: the session and its query both.
      useSessionStore.setState({ viewer: saved });
      setViewerData(queryClient, saved);
      toast.success('Profile saved');
      close();
    },
    onError: (error) => toast.error(error.message || 'We could not save it. Try again in a minute.'),
  });

  /** Whether anything differs from what is saved, spaces aside: Save
      stays off until it does (Hillary, 2026-12-22). A town counts only
      with a neighbourhood, as only then is it saved. */
  const changed =
    firstName.trim() !== (viewer.firstName ?? '').trim() ||
    surname.trim() !== (viewer.surname ?? '').trim() ||
    area.trim() !== placeArea ||
    (area.trim() !== '' && town !== placeTown);

  function submit(event: FormEvent) {
    event.preventDefault();
    // Enter in a box sends the form even with Save off.
    if (!changed) return;
    if (!firstName.trim() || !surname.trim()) {
      toast.error('Enter your first name and surname.');
      return;
    }
    save.mutate();
  }

  return (
    <form onSubmit={submit}>
      <Stack gap={5}>
        <PhotoField onPicked={onPicked} />
        <FieldRow>
          <Field
            label="First name"
            autoComplete="given-name"
            placeholder="e.g. Tarisai"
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
        </FieldRow>
        <FieldRow>
          <Field
            label="Neighbourhood"
            autoComplete="address-level3"
            placeholder="e.g. Mbare"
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
        <Button type="submit" size="lg" block loading={save.isPending} disabled={!changed}>
          Save
        </Button>
      </Stack>
    </form>
  );
}

/** A photo chosen and checked, to crop. */
interface Picked {
  src: string;
  width: number;
  height: number;
}

/**
 * Their photo, large and round, with a blue pencil on its edge to choose
 * one (version 1's design, Hillary, 2026-12-22), and Remove photo under it
 * once there is one. A photo chosen is checked (PhotoCrop's limits), cropped
 * round in our own frame (CropStep), then
 * saved at once, apart from Save. Optional: their initials show without.
 */
function PhotoField({ onPicked }: { onPicked: (picked: Picked) => void }) {
  const queryClient = useQueryClient();
  const viewer = useSessionStore((state) => state.viewer);
  const input = useRef<HTMLInputElement>(null);
  const remove = useMutation({
    mutationFn: async () => {
      await apiSend('/me/photo', 'DELETE');
      await refreshViewer(queryClient);
    },
    onSuccess: () => toast.success('Photo removed'),
    onError: (error) => toast.error(error.message),
  });
  const photo = viewer?.photo;

  /** Checks the photo chosen, then opens the crop, or says what is wrong. */
  async function read(file: File) {
    const checked = await checkPhoto(file);
    if ('problem' in checked) toast.error(checked.problem);
    else onPicked(checked);
  }

  return (
    <div className={styles.photoBlock}>
      <div className={styles.photoCircle}>
        <Avatar size={112} initials={initialsOf(viewer ? viewerName(viewer) : '')} photo={photo} />
        <button
          type="button"
          className={styles.photoEdit}
          title={photo ? 'Change photo' : 'Add photo'}
          aria-label={photo ? 'Change photo' : 'Add photo'}
          onClick={() => input.current?.click()}
        >
          <PencilIcon size={16} />
        </button>
      </div>
      {photo ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          loading={remove.isPending}
          onClick={() => remove.mutate()}
        >
          Remove photo
        </Button>
      ) : null}
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void read(file);
          // Cleared, so the same photo chosen again still opens the crop.
          event.target.value = '';
        }}
      />
    </div>
  );
}

/** Crop photo: our round frame (PhotoCrop); Apply saves it at once. */
function CropStep({ picked, onDone }: { picked: Picked; onDone: () => void }) {
  const queryClient = useQueryClient();
  const crop = useRef<PhotoCropHandle | null>(null);
  const apply = useMutation({
    mutationFn: async () => {
      if (!crop.current) throw new Error('The photo is not ready yet.');
      await uploadProfilePhoto(await crop.current.toFile());
      await refreshViewer(queryClient);
    },
    onSuccess: () => {
      toast.success('Photo saved');
      onDone();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <Stack gap={5}>
      <PhotoCrop src={picked.src} width={picked.width} height={picked.height} cropRef={crop} />
      <div className={styles.cropButtons}>
        <Button type="button" variant="secondary" size="lg" block disabled={apply.isPending} onClick={onDone}>
          Cancel
        </Button>
        <Button type="button" size="lg" block loading={apply.isPending} onClick={() => apply.mutate()}>
          Apply
        </Button>
      </div>
    </Stack>
  );
}

/** "Tarisai M." → "TM": at most two letters, as in the header. */
function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part.replace(/[^\p{L}]/gu, '').charAt(0))
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

/** The phone number: verified with a code by SMS. */
export function PhoneSheet({ verified, onClose }: { verified: boolean; onClose: () => void }) {
  return (
    <Sheet narrow title={verified ? 'Change number' : 'Verify your number'} onClose={onClose}>
      <PhoneBody />
    </Sheet>
  );
}

function PhoneBody() {
  const close = useCloseSheet();
  return (
    <Stack gap={4}>
      <PhoneForm onDone={close} />
    </Stack>
  );
}

/** The email they sign in with: a code goes to the new one first. */
export function EmailSheet({ current, onClose }: { current: string | null; onClose: () => void }) {
  return (
    <Sheet narrow title={current ? 'Change email' : 'Add email'} onClose={onClose}>
      <EmailBody current={current} />
    </Sheet>
  );
}

function EmailBody({ current }: { current: string | null }) {
  const close = useCloseSheet();
  const queryClient = useQueryClient();
  const viewerId = useSessionStore((state) => state.viewer?.id);
  const [email, setEmail] = useState('');
  /** The new email a code went to; the code step shows once it is set. */
  const [pending, setPending] = useState<string | null>(null);
  const [code, setCode] = useState('');

  const send = useMutation({
    mutationFn: async (to: string) => {
      if (!(await requestEmailChange(to))) throw new Error('We could not send a code to that email. Check it and try again.');
      return to;
    },
    onSuccess: (to) => {
      setCode('');
      setPending(to);
    },
    onError: (error) => toast.error(error.message),
  });

  const verify = useMutation({
    mutationFn: async () => {
      if (!pending || !(await changeEmail(pending, code.trim()))) {
        throw new Error('That code is not right, or the email is already on another account.');
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['me', viewerId, 'email'] });
      toast.success('Email saved');
      close();
    },
    onError: (error) => toast.error(error.message),
  });

  if (pending) {
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (code.length < 6) {
            toast.error('Enter the 6 digit code.');
            return;
          }
          verify.mutate();
        }}
      >
        <Stack gap={5}>
          <p className={styles.lead}>
            Enter the code we sent to <strong>{pending}</strong>.
          </p>
          <Field
            label="Code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="e.g. 123456"
            autoFocus
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
          />
          <Button type="submit" size="lg" block loading={verify.isPending}>
            Verify email
          </Button>
          <Button type="button" variant="secondary" size="lg" block onClick={() => setPending(null)}>
            Back
          </Button>
        </Stack>
      </form>
    );
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const to = email.trim();
        if (!to || to === current) {
          toast.error('Enter a new email.');
          return;
        }
        send.mutate(to);
      }}
    >
      <Stack gap={5}>
        <Field
          label="New email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="e.g. johndoe@gmail.com"
          autoFocus
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Button type="submit" size="lg" block loading={send.isPending}>
          Send code
        </Button>
      </Stack>
    </form>
  );
}

/** The password: the current one first, when there is one. */
export function PasswordSheet({ set, onClose }: { set: boolean; onClose: () => void }) {
  return (
    <Sheet narrow title={set ? 'Change password' : 'Add password'} onClose={onClose}>
      <PasswordBody set={set} />
    </Sheet>
  );
}

function PasswordBody({ set }: { set: boolean }) {
  const close = useCloseSheet();
  const queryClient = useQueryClient();
  const viewerId = useSessionStore((state) => state.viewer?.id);
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');

  const save = useMutation({
    mutationFn: () => apiSend('/me/password', 'PUT', { password, ...(set ? { currentPassword } : {}) }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['me', viewerId, 'password'] });
      toast.success('Password saved');
      close();
    },
    onError: (error) => toast.error(error.message || 'We could not save it. Try again in a minute.'),
  });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (set && !currentPassword) {
          toast.error('Enter your current password.');
          return;
        }
        if (!password) {
          toast.error('Enter a new password.');
          return;
        }
        if (password.length < 8) {
          toast.error('Choose a longer password, at least 8 characters.');
          return;
        }
        save.mutate();
      }}
    >
      <Stack gap={5}>
        {set ? (
          <Field
            label="Current password"
            type="password"
            autoComplete="current-password"
            placeholder="Your password now"
            autoFocus
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
          />
        ) : null}
        <Field
          label="New password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          autoFocus={!set}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Button
          type="submit"
          size="lg"
          block
          loading={save.isPending}
        >
          Save
        </Button>
      </Stack>
    </form>
  );
}

/** Delete account: said plainly, confirmed, then signed out. */
export function DeleteAccountSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet narrow title="Delete account" onClose={onClose}>
      <DeleteBody />
    </Sheet>
  );
}

function DeleteBody() {
  const close = useCloseSheet();
  const router = useRouter();
  const signOut = useSessionStore((state) => state.signOut);
  const remove = useMutation({
    mutationFn: () => apiSend('/me/delete', 'POST'),
    onSuccess: () => {
      toast.success('Your account is deleted');
      signOut();
      router.replace('/');
    },
    onError: (error) => toast.error(error.message || 'We could not delete it. Try again in a minute.'),
  });

  return (
    <Stack gap={4}>
      <p className={styles.lead}>Your listings, offers and saved listings go. This cannot be undone.</p>
      <Button size="lg" block className={styles.deleteConfirm} loading={remove.isPending} onClick={() => remove.mutate()}>
        Delete my account
      </Button>
      <Button variant="secondary" size="lg" block onClick={close}>
        Cancel
      </Button>
    </Stack>
  );
}
