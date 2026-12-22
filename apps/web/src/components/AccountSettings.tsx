'use client';

/**
 * AccountSettings: how they sign in and their account, as rows showing what
 * is set now, under their profile on My profile (Hillary, 2026-12-22, so
 * the page is not empty on a laptop). Each row opens a sheet for that one
 * thing (AccountSheets); nothing is a form until it is tapped.
 *
 * `useSignInDetails` reads what the rows say; My profile waits for it with
 * the rest of the page (rule 12).
 */

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSessionStore } from '@snt/core';
import { Bone, ListGroup, ListRow } from '@snt/ui';
import { InfoIcon, LockIcon, MailIcon, PhoneIcon, SignOutIcon, TrashIcon } from '@snt/ui/icons';
import { shownPhone } from '@/components/VerifyPhone';
import { DeleteAccountSheet, EmailSheet, PasswordSheet, PhoneSheet } from '@/components/AccountSheets';
import { signInEmail } from '@/lib/account';
import { apiGet } from '@/lib/query';

/** The email they sign in with and whether they have a password. */
export function useSignInDetails() {
  const viewerId = useSessionStore((state) => state.viewer?.id);
  const email = useQuery({
    queryKey: ['me', viewerId, 'email'],
    queryFn: signInEmail,
    enabled: Boolean(viewerId),
  });
  const password = useQuery({
    queryKey: ['me', viewerId, 'password'],
    queryFn: () => apiGet<{ set: boolean }>('/me/password').then((data) => data.set),
    enabled: Boolean(viewerId),
  });
  return {
    email: email.data ?? null,
    passwordSet: Boolean(password.data),
    pending: email.isPending || password.isPending,
  };
}

type Open = 'phone' | 'email' | 'password' | 'delete' | null;

export function AccountSettings({ sectionClassName }: { sectionClassName?: string }) {
  const viewer = useSessionStore((state) => state.viewer);
  const signOut = useSessionStore((state) => state.signOut);
  const { email, passwordSet } = useSignInDetails();
  const [open, setOpen] = useState<Open>(null);
  const verified = Boolean(viewer?.phoneVerified && viewer.phone);

  return (
    <>
      {/* Their own number and email never show in recordings
          (components/Clarity). */}
      <h2 className={sectionClassName}>Sign in</h2>
      <div data-clarity-mask="true">
        <ListGroup>
          <ListRow
            onClick={() => setOpen('phone')}
            icon={<PhoneIcon size={19} />}
            label="Phone number"
            value={verified ? shownPhone(viewer!.phone!) : 'Not verified'}
          />
          <ListRow onClick={() => setOpen('email')} icon={<MailIcon size={19} />} label="Email" value={email ?? 'Not added'} />
          <ListRow
            onClick={() => setOpen('password')}
            icon={<LockIcon size={19} />}
            label="Password"
            value={passwordSet ? '••••••••' : 'Not added'}
          />
        </ListGroup>
      </div>

      <h2 className={sectionClassName}>Account</h2>
      <ListGroup>
        <ListRow href="/help" icon={<InfoIcon size={19} />} label="Safety tips" />
        <ListRow onClick={signOut} icon={<SignOutIcon size={19} />} label="Sign out" chevron={false} />
        <ListRow
          onClick={() => setOpen('delete')}
          icon={<TrashIcon size={19} />}
          label="Delete account"
          chevron={false}
          danger
        />
      </ListGroup>

      {open === 'phone' ? <PhoneSheet verified={verified} onClose={() => setOpen(null)} /> : null}
      {open === 'email' ? <EmailSheet current={email} onClose={() => setOpen(null)} /> : null}
      {open === 'password' ? <PasswordSheet set={passwordSet} onClose={() => setOpen(null)} /> : null}
      {open === 'delete' ? <DeleteAccountSheet onClose={() => setOpen(null)} /> : null}
    </>
  );
}

/** The same rows in bones' place, for My profile's skeleton. */
export function AccountSettingsSkeleton({ sectionClassName }: { sectionClassName?: string }) {
  return (
    <>
      <h2 className={sectionClassName}>Sign in</h2>
      <ListGroup>
        <ListRow icon={<PhoneIcon size={19} />} label="Phone number" badge={<Bone width={96} height={14} />} />
        <ListRow icon={<MailIcon size={19} />} label="Email" badge={<Bone width={120} height={14} />} />
        <ListRow icon={<LockIcon size={19} />} label="Password" badge={<Bone width={64} height={14} />} />
      </ListGroup>
      <h2 className={sectionClassName}>Account</h2>
      <ListGroup>
        <ListRow icon={<InfoIcon size={19} />} label="Safety tips" />
        <ListRow icon={<SignOutIcon size={19} />} label="Sign out" chevron={false} />
        <ListRow icon={<TrashIcon size={19} />} label="Delete account" chevron={false} danger />
      </ListGroup>
    </>
  );
}
