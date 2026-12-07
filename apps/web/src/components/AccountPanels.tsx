'use client';

/**
 * AccountPanels: what a user can change about their account, in the order
 * of sign up (app/signup): their details (first name, surname, neighbourhood
 * and town), the email and password they sign in with, and their phone
 * number, which lets them post and make offers once verified (VerifyPhone).
 * On My profile from 768px up, under the profile; on a phone, on Settings.
 *
 * A new email only counts once the code sent to it is entered; until then
 * the old one stays. The password works straight away.
 */

import { useEffect, useId, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Bone, Button, Dropdown, Field, FieldRow, Panel } from '@snt/ui';
import { DEFAULT_TOWN, TOWNS, useSessionStore, type Town, type Viewer } from '@snt/core';
import { PhoneForm, shownPhone } from '@/components/VerifyPhone';
import { changeEmail, requestEmailChange, signInEmail } from '@/lib/account';
import { ApiError, apiSend } from '@/lib/query';
import { setViewerData } from '@/lib/viewer';
import styles from './AccountPanels.module.css';

const TOWN_OPTIONS = TOWNS.map((town) => ({ value: town, label: town }));

export function AccountPanels() {
  const viewer = useSessionStore((state) => state.viewer);
  return (
    <>
      {/* Drawn once who they are is known, so its boxes start filled in. */}
      {viewer ? <DetailsPanel key={viewer.id} viewer={viewer} /> : null}
      <SignInPanels />
    </>
  );
}

/** "Mbare, Harare" → ["Mbare", "Harare"]; a town not on our list, the first. */
function placeOf(location: string | undefined): [string, Town] {
  if (!location) return ['', DEFAULT_TOWN];
  const comma = location.lastIndexOf(',');
  const area = comma < 0 ? location : location.slice(0, comma);
  const town = comma < 0 ? '' : location.slice(comma + 1).trim();
  return [area.trim(), (TOWNS as readonly string[]).includes(town) ? (town as Town) : DEFAULT_TOWN];
}

function DetailsPanel({ viewer }: { viewer: Viewer }) {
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
      toast.success('Details saved');
    },
    onError: (error) => toast.error(error.message || 'We could not save them. Try again in a minute.'),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!firstName.trim() || !surname.trim()) {
      toast.error('Enter your first name and surname.');
      return;
    }
    save.mutate();
  }

  return (
    <Panel padded>
      <form onSubmit={submit}>
        <h2 className={styles.heading}>Your details</h2>
        <p className={styles.lead}>Others see only your first name and the first letter of your surname.</p>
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
        <div className={styles.gap}>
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
        </div>
        <Button type="submit" block className={styles.save} loading={save.isPending}>
          Save
        </Button>
      </form>
    </Panel>
  );
}

/** Email and password, then the phone number. */
function SignInPanels() {
  const viewer = useSessionStore((state) => state.viewer);
  /** Changing a verified number: the form shows again. */
  const [changingPhone, setChangingPhone] = useState(false);
  /** The email they sign in with now, if they have one. */
  const [current, setCurrent] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  /** The new email a code went to; the code step shows once it is set. */
  const [pending, setPending] = useState<string | null>(null);
  const [code, setCode] = useState('');

  useEffect(() => {
    void signInEmail().then((now) => {
      setCurrent(now);
      setEmail(now ?? '');
    });
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    const newEmail = email.trim() && email.trim() !== current ? email.trim() : undefined;
    if (!newEmail && !password) {
      toast('Nothing to save yet.');
      return;
    }
    if (password && password.length < 8) {
      toast.error('Choose a longer password, at least 8 characters.');
      return;
    }
    setBusy(true);
    if (password) {
      const error = await apiSend('/me/password', 'PUT', { password }).then(
        () => null,
        (problem: unknown) => problem,
      );
      if (error) {
        setBusy(false);
        toast.error(error instanceof ApiError ? error.message : 'We could not save it. Try again in a minute.');
        return;
      }
      setPassword('');
      if (!newEmail) toast.success('Password saved');
    }
    if (newEmail) {
      const sent = await requestEmailChange(newEmail);
      if (!sent) {
        setBusy(false);
        toast.error('We could not send a code to that email. Check it and try again.');
        return;
      }
      setCode('');
      setPending(newEmail);
    }
    setBusy(false);
  }

  /** The code for the new email: right, and it becomes their email. */
  async function verifyEmail(event: FormEvent) {
    event.preventDefault();
    if (!pending) return;
    setBusy(true);
    const changed = await changeEmail(pending, code.trim());
    setBusy(false);
    if (!changed) {
      toast.error('That code is not right, or the email is already on another account.');
      return;
    }
    setCurrent(pending);
    setEmail(pending);
    setPending(null);
    toast.success('Email saved');
  }

  return (
    <>
      <Panel padded>
        {pending ? (
          <form onSubmit={verifyEmail}>
            <h2 className={styles.heading}>Verify your email</h2>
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
            <p className={styles.note}>
              While email is being set up, no email is sent: the code is 123456.
            </p>
            <Button type="submit" block className={styles.save} loading={busy} disabled={code.length < 6}>
              Verify email
            </Button>
            <Button
              type="button"
              variant="secondary"
              block
              className={styles.cancel}
              onClick={() => {
                setPending(null);
                setEmail(current ?? '');
              }}
            >
              Cancel
            </Button>
          </form>
        ) : (
          <form onSubmit={save}>
            <h2 className={styles.heading}>Email and password</h2>
            <p className={styles.lead}>
              {current
                ? `You sign in with ${current} and your password.`
                : 'Add them to sign in with your email as well as your phone.'}
            </p>
            <FieldRow>
              <Field
                label="Email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="e.g. johndoe@gmail.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              <Field
                label={current ? 'New password' : 'Password'}
                type="password"
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </FieldRow>
            <Button type="submit" block className={styles.save} loading={busy}>
              Save
            </Button>
          </form>
        )}
      </Panel>
      <Panel padded>
        <h2 className={styles.heading}>Phone number</h2>
        {viewer?.phoneVerified && viewer.phone && !changingPhone ? (
          <>
            <p className={styles.lead}>
              {shownPhone(viewer.phone)} is verified. You can post listings
              and send offers.
            </p>
            <Button variant="secondary" block onClick={() => setChangingPhone(true)}>
              Change number
            </Button>
          </>
        ) : (
          <>
            <p className={styles.lead}>
              Verify your phone number to post listings and send offers.
            </p>
            <PhoneForm onDone={() => setChangingPhone(false)} />
          </>
        )}
      </Panel>
    </>
  );
}

/** One box's place while loading: its label, then the pill. */
function BoneField({ label }: { label: string }) {
  return (
    <div className={styles.field}>
      <span className={styles.label}>{label}</span>
      <Bone shape="pill" height={44} />
    </div>
  );
}

/** The panels while loading: the same headings, rows and buttons, in bones. */
export function AccountPanelsSkeleton() {
  return (
    <>
      <Panel padded>
        <h2 className={styles.heading}>Your details</h2>
        <p className={styles.lead}>Others see only your first name and the first letter of your surname.</p>
        <FieldRow>
          <BoneField label="First name" />
          <BoneField label="Surname" />
        </FieldRow>
        <div className={styles.gap}>
          <FieldRow>
            <BoneField label="Neighbourhood" />
            <BoneField label="City or town" />
          </FieldRow>
        </div>
        <Bone shape="pill" height={44} className={styles.save} />
      </Panel>
      <Panel padded>
        <h2 className={styles.heading}>Email and password</h2>
        <Bone width={220} height={14} className={styles.lead} />
        <FieldRow>
          <BoneField label="Email" />
          <BoneField label="Password" />
        </FieldRow>
        <Bone shape="pill" height={44} className={styles.save} />
      </Panel>
      <Panel padded>
        <h2 className={styles.heading}>Phone number</h2>
        <Bone width={240} height={14} className={styles.lead} />
        <Bone shape="pill" height={44} />
      </Panel>
    </>
  );
}
