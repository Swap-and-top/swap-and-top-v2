'use client';

/**
 * Edit store details (docs/product/accounts-and-stores.md): the name, the
 * store's phone number, the description, opening hours and area. A new name
 * shows "formerly …" under it on the store page for 30 days. The phone number
 * is for calls and WhatsApp; empty, the owner's own is used. The web address
 * does not change. Reached from Me and the console's Store profile.
 *
 * At its top, the store's logo: chosen, it is shrunk, saved and shown at
 * once (PUT /api/stores/{id}/logo), apart from Save; Remove logo puts its
 * initials back.
 * Staff and others are told it is the owner's.
 *
 * At its foot, View as buyer beside Close store, which checks first: its page and listings come
 * down for everyone, staff lose access, any pass time left goes; the owner
 * carries on as a person.
 *
 * The store is loaded through TanStack Query; the form is drawn once it has
 * come, starting from what was loaded, and saving and closing are mutations.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { DEFAULT_TOWN, TOWNS, useSessionStore, type Category, type Town } from '@snt/core';
import { StoreCategories } from '@/components/StoreCategories';
import {
  AppHeader,
  Button,
  ButtonLink,
  Dropdown,
  Field,
  FieldRow,
  Panel,
  Screen,
  ScreenBody,
  Sheet,
  SignInGate,
  Stack,
  startPageLoad,
  StoreMark,
  TitleIcon,
} from '@snt/ui';
import { uploadLogo } from '@/lib/photos';
import { apiSend, publicGet, QueryProblem } from '@/lib/query';
import { refreshStore } from '@/lib/refresh';
import { refreshViewer } from '@/lib/viewer';
import { VerifyPanel } from './VerifyPanel';
import { StoreFormSkeleton } from './Skeleton';
import styles from './page.module.css';
import { PencilIcon } from '@snt/ui/icons';

const TOWN_OPTIONS = TOWNS.map((town) => ({ value: town, label: town }));

/** "Avondale, Harare" → its neighbourhood and town; a place without a known
    town stays whole, on Harare. */
function splitPlace(place: string): { area: string; town: Town } {
  const at = place.lastIndexOf(',');
  const town = at > 0 ? place.slice(at + 1).trim() : '';
  return (TOWNS as readonly string[]).includes(town)
    ? { area: place.slice(0, at).trim(), town: town as Town }
    : { area: place.trim(), town: DEFAULT_TOWN };
}

/** The store's details as its page has them. */
interface StoreDetails {
  name: string;
  initials: string;
  formerName?: string;
  verified: boolean;
  description: string;
  openingHours: string;
  location: string;
  /** What it sells: its page's tabs. */
  categories?: Category[];
}

type Mine = { id: string; role: 'owner' | 'staff'; phone?: string; logo?: string };

export default function EditStorePage({ slug }: { slug: string }) {
  const known = useSessionStore((state) => state.viewer !== null);
  const mine = useSessionStore((state) => state.viewer?.stores.find((store) => store.slug === slug));
  const owner = mine?.role === 'owner';
  const loaded = useQuery({
    queryKey: ['store', slug, 'page'],
    queryFn: () => publicGet<StoreDetails>(`/stores/${encodeURIComponent(slug)}`),
  });
  /** Just closed: on its way to Me, so never "Only the store's owner…"
      as the store leaves their list. */
  const [closed, setClosed] = useState(false);

  return (
    <Screen>
      <AppHeader />
      <ScreenBody>
        <SignInGate>
          <Stack gap={6}>
            <h1 className={styles.title}>
              <TitleIcon>
                <PencilIcon size={18} />
              </TitleIcon>
              Edit store details
            </h1>
            {!known || closed ? (
              <StoreFormSkeleton logo={Boolean(mine?.logo)} />
            ) : !owner || !mine ? (
              <>
                <Panel padded>
                  <p className={styles.lead}>Only the store’s owner can change its details.</p>
                </Panel>
                <ButtonLink href="/me" variant="secondary" block>
                  Back to my profile
                </ButtonLink>
              </>
            ) : loaded.isError ? (
              <QueryProblem error={loaded.error} onRetry={() => void loaded.refetch()} />
            ) : loaded.data ? (
              <StoreForm
                slug={slug}
                mine={mine}
                store={loaded.data}
                onClosed={() => setClosed(true)}
              />
            ) : (
              <StoreFormSkeleton logo={Boolean(mine?.logo)} />
            )}
          </Stack>
        </SignInGate>
      </ScreenBody>
    </Screen>
  );
}

/** The form, its Verified store panel and Close store, from the store as loaded. */
function StoreForm({
  slug,
  mine,
  store,
  onClosed,
}: {
  slug: string;
  mine: Mine;
  store: StoreDetails;
  onClosed: () => void;
}) {
  const router = useRouter();
  const townLabel = useId();
  const queryClient = useQueryClient();
  const place = splitPlace(store.location);
  const [name, setName] = useState(store.name);
  /** As loaded, for the "formerly" note and the close sheet. */
  const savedName = store.name;
  /** The name shown as "formerly …" after a rename: the one already
      showing from a rename this month, else the name now. */
  const formerName = store.formerName ?? store.name;
  /** Verified store: a new name pauses it. */
  const verified = store.verified;
  const [phone, setPhone] = useState(mine.phone ?? '');
  const [description, setDescription] = useState(store.description);
  const [hours, setHours] = useState(store.openingHours);
  const [categories, setCategories] = useState<Category[]>(store.categories ?? []);
  const [area, setArea] = useState(place.area);
  const [town, setTown] = useState<Town>(place.town);

  /** The details as typed, the way they are saved. */
  const now = {
    name: name.trim(),
    phone: phone.trim(),
    description: description.trim(),
    openingHours: hours.trim(),
    location: `${area.trim()}, ${town}`,
    categories: [...categories].sort(),
  };
  /** As last saved: Save stays off until something differs from it. */
  const [saved, setSaved] = useState(() => ({
    name: store.name,
    phone: (mine.phone ?? '').trim(),
    description: store.description,
    openingHours: store.openingHours,
    location: `${place.area}, ${place.town}`,
    categories: [...(store.categories ?? [])].sort(),
  }));
  const changed = JSON.stringify(now) !== JSON.stringify(saved);
  /** The check before closing it is open. */
  const [closing, setClosing] = useState(false);
  /** The owner's own number, "077 123 4567", for "we will call you". */
  const ownerPhone = useSessionStore((state) => {
    const own = state.viewer?.phone;
    return own ? `0${own.slice(4, 6)} ${own.slice(6, 9)} ${own.slice(9)}` : undefined;
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const sent = now;
      await apiSend(`/stores/${encodeURIComponent(mine.id)}`, 'PATCH', {
        name: sent.name,
        phone: sent.phone,
        description: sent.description,
        openingHours: sent.openingHours,
        location: sent.location,
        // None chosen (a store from before): left as it is.
        ...(sent.categories.length ? { categories: sent.categories } : {}),
      });
      // What is saved is what this page shows next time, at once.
      queryClient.setQueryData<StoreDetails>(['store', slug, 'page'], (old) =>
        old
          ? {
              ...old,
              name: sent.name,
              description: sent.description,
              openingHours: sent.openingHours,
              location: sent.location,
              categories: sent.categories.length ? sent.categories : old.categories,
            }
          : old,
      );
      setSaved(sent);
      // A new name shows on Me and in the console at once.
      await refreshViewer(queryClient);
      await refreshStore(slug);
    },
    // They stay here, to change anything else; the store's page is a tap
    // away when they want to see it.
    onSuccess: () => toast.success('Changes saved'),
    onError: (error) => toast.error(error.message),
  });

  const closeMutation = useMutation({
    mutationFn: async () => {
      await apiSend(`/stores/${encodeURIComponent(mine.id)}/close`, 'POST');
      onClosed();
      // Who they are now leaves the store out, for Me and Post as.
      await refreshViewer(queryClient);
      await refreshStore(slug);
    },
    onSuccess: () => {
      toast.success(`${savedName} is closed`);
      startPageLoad();
      // Replaced, so Back does not return to a closed store's details.
      router.replace('/me');
    },
    onError: (error) => toast.error(error.message),
  });
  const busy = saveMutation.isPending || closeMutation.isPending;

  function save(event: FormEvent) {
    event.preventDefault();
    if (name.trim().length < 2) {
      toast.error('Enter the store’s name.');
      return;
    }
    if (!area.trim()) {
      toast.error('Enter the store’s neighbourhood.');
      return;
    }
    saveMutation.mutate();
  }

  // Come from a pill on the store's page (#store-hours and so on): the box
  // it names, in view and ready to type in.
  useEffect(() => {
    const target = window.location.hash ? document.getElementById(window.location.hash.slice(1)) : null;
    if (!target) return;
    const box = target.matches('input, textarea, button')
      ? target
      : target.querySelector<HTMLElement>('input, textarea, button');
    target.scrollIntoView({ block: 'center' });
    box?.focus({ preventScroll: true });
  }, []);

  return (
    <>
      <Panel padded>
        <form onSubmit={save}>
          <Stack gap={5}>
            <p className={styles.lead}>{savedName}, as buyers see it on its page.</p>
            <LogoField storeId={mine.id} slug={slug} initials={store.initials} logo={mine.logo} />
            <Field
              id="store-name"
              label="Store name"
              placeholder="e.g. Kopje Computers"
              maxLength={60}
              value={name}
              onChange={(event) => setName(event.target.value)}
              hint={
                name.trim() !== savedName && name.trim() !== formerName
                  ? `Your store page will show “formerly ${formerName}” for 30 days.${
                      verified ? ' Verified store pauses until we check again.' : ''
                    }`
                  : undefined
              }
            />
            <Field
              label="Store phone number"
              placeholder="e.g. 077 123 4567"
              inputMode="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              hint="For calls and WhatsApp. Leave it empty to use your own number."
            />
            <label className={styles.field}>
              <span className={styles.label}>About the store</span>
              <textarea
                id="store-about"
                className={styles.textarea}
                rows={3}
                maxLength={300}
                placeholder="e.g. Laptops, phones and parts. Swaps welcome."
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </label>
            <Field
              id="store-hours"
              label="Opening hours"
              placeholder="e.g. Mon to Sat, 8am to 5pm"
              maxLength={80}
              value={hours}
              onChange={(event) => setHours(event.target.value)}
            />
            <FieldRow>
              <Field
                id="store-area"
                label="Neighbourhood"
                placeholder="e.g. Avondale"
                value={area}
                onChange={(event) => setArea(event.target.value)}
              />
              <div className={styles.town}>
                <span id={townLabel} className={styles.label}>
                  City or town
                </span>
                <Dropdown value={town} options={TOWN_OPTIONS} onChange={setTown} labelledBy={townLabel} />
              </div>
            </FieldRow>
            <StoreCategories id="store-sells" value={categories} onChange={setCategories} />
            {/* Off until something differs from what is saved. */}
            <Button type="submit" size="lg" block loading={saveMutation.isPending} disabled={busy || !changed}>
              Save
            </Button>
          </Stack>
        </form>
      </Panel>
      <VerifyPanel storeId={mine.id} phone={ownerPhone} />
      {/* At the foot: the store as buyers see it, and closing it. */}
      <div className={styles.footButtons}>
        <ButtonLink href={`/store/${slug}`} variant="secondary">
          View as buyer
        </ButtonLink>
        <Button variant="secondary" className={styles.close} onClick={() => setClosing(true)}>
          Close store
        </Button>
      </div>
      {closing ? (
        <Sheet narrow title={`Close ${savedName}`} onClose={() => setClosing(false)}>
          <Stack gap={4}>
            <p className={styles.lead}>
              Are you sure you want to close {savedName}? Its page and its listings come down for everyone,
              staff lose access, and any store pass time left is lost. It can’t be opened again. Your own
              account and listings stay as they are.
            </p>
            <Button variant="secondary" size="lg" block onClick={() => setClosing(false)}>
              Keep the store
            </Button>
            <Button
              size="lg"
              block
              className={styles.closeConfirm}
              loading={closeMutation.isPending}
              onClick={() => closeMutation.mutate()}
            >
              Close store
            </Button>
          </Stack>
        </Sheet>
      ) : null}
    </>
  );
}

/** The logo: the store's mark as it shows, and a button to choose one (or
    another), with Remove logo once there is one. Saved as soon as chosen. */
function LogoField({
  storeId,
  slug,
  initials,
  logo,
}: {
  storeId: string;
  slug: string;
  initials: string;
  logo?: string;
}) {
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const after = async () => {
    // Me, the console and the store page show it at once.
    await refreshViewer(queryClient);
    await refreshStore(slug);
  };
  const choose = useMutation({
    mutationFn: async (file: File) => {
      await uploadLogo(storeId, file);
      await after();
    },
    onSuccess: () => toast.success('Logo saved'),
    onError: (error) => toast.error(error.message),
  });
  const remove = useMutation({
    mutationFn: async () => {
      await apiSend(`/stores/${encodeURIComponent(storeId)}/logo`, 'DELETE');
      await after();
    },
    onSuccess: () => toast.success('Logo removed'),
    onError: (error) => toast.error(error.message),
  });
  const busy = choose.isPending || remove.isPending;
  return (
    <div id="store-logo" className={styles.field}>
      <span className={styles.label}>Logo</span>
      <div className={styles.logoRow}>
        <StoreMark initials={initials} logo={logo} size={64} />
        <div className={styles.logoButtons}>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={choose.isPending}
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            {logo ? 'Change logo' : 'Add logo'}
          </Button>
          {logo ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={remove.isPending}
              disabled={busy}
              onClick={() => remove.mutate()}
            >
              Remove logo
            </Button>
          ) : null}
        </div>
        <input
          ref={input}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) choose.mutate(file);
            event.target.value = '';
          }}
        />
      </div>
      <span className={styles.hint}>Shows in place of its initials.</span>
    </div>
  );
}
