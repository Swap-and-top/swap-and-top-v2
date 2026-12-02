'use client';

/**
 * Open a store: a short form, the store's name and where it is (docs/
 * product/accounts-and-stores.md). It opens as a free store, up to 5 live
 * listings for sale or swap, run from the person's own account; a pass and
 * the Verified store badge come later, when wanted. Reached from the listing
 * limit message and from Me.
 */

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { DEFAULT_TOWN, FREE_STORE_LIMIT, TOWNS, type Category, type Town } from '@snt/core';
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
  SignInGate,
  Stack,
  startPageLoad,
  StoreMark,
  TitleIcon,
} from '@snt/ui';
import { uploadLogo } from '@/lib/photos';
import { refreshStore } from '@/lib/refresh';
import { apiSend } from '@/lib/query';
import { refreshViewer } from '@/lib/viewer';
import styles from './page.module.css';
import { StorefrontIcon } from '@snt/ui/icons';

const TOWN_OPTIONS = TOWNS.map((town) => ({ value: town, label: town }));

export default function OpenStorePage() {
  const router = useRouter();
  const townLabel = useId();
  const [name, setName] = useState('');
  const [area, setArea] = useState('');
  const [town, setTown] = useState<Town>(DEFAULT_TOWN);
  /** What it sells: none until chosen, at least one needed. */
  const [categories, setCategories] = useState<Category[]>([]);
  /** The rest, as on Edit store details, all for now or later. */
  const [phone, setPhone] = useState('');
  const [description, setDescription] = useState('');
  const [hours, setHours] = useState('');
  /** The logo chosen, and its picture to show before it is uploaded. */
  const [logo, setLogo] = useState<{ file: File; url: string } | null>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  /** What is still needed, each with what to say under it. */
  const missing: Record<string, string> = {};
  if (name.trim().length < 2) missing.name = 'Enter the store’s name.';
  if (!area.trim()) missing.area = 'Enter its neighbourhood.';
  if (categories.length === 0) missing.categories = 'Choose what the store sells.';
  /** Open store was pressed with something missing: those boxes show in
      red, as on the posting form, and clear as they are filled in. */
  const [checked, setChecked] = useState(false);
  const errorFor = (key: string) => (checked ? missing[key] : undefined);

  const openStore = useMutation({
    mutationFn: async () => {
      const data = await apiSend<{ id: string; slug: string }>('/stores', 'POST', {
        name: name.trim(),
        location: `${area.trim()}, ${town}`,
        categories,
        phone: phone.trim(),
        description: description.trim(),
        openingHours: hours.trim(),
      });
      // The logo goes up once the store is there to hold it. If it fails,
      // the store is still open, and the logo can be added from Edit
      // store details.
      if (logo) {
        try {
          await uploadLogo(data.id, logo.file);
        } catch {
          toast.error('Your store is open, but the logo did not upload. Add it from Edit store details.');
        }
      }
      // Who they are now includes the store, for Post as and Me.
      await refreshViewer(queryClient);
      await refreshStore(data.slug);
      return data;
    },
    onSuccess: (data) => {
      toast.success('Your store is open');
      startPageLoad();
      // To the owner's page for it, where they add their first item and
      // share its link, not the page buyers see.
      router.push(`/me/stores/${data.id}`);
    },
    onError: (error) => toast.error(error.message || 'We could not open it. Try again in a minute.'),
  });

  function open(event: FormEvent) {
    event.preventDefault();
    if (Object.keys(missing).length) {
      // Mark them, and bring the first into view.
      setChecked(true);
      window.setTimeout(() => {
        document
          .querySelector('[aria-invalid="true"], [data-missing]')
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 0);
      return;
    }
    openStore.mutate();
  }

  return (
    <Screen>
      <AppHeader />
      <ScreenBody>
        <SignInGate>
          <Stack gap={6}>
            <h1 className={styles.title}>
              <TitleIcon>
                <StorefrontIcon size={18} />
              </TitleIcon>
              Open a store
            </h1>
            <Panel padded>
              <form onSubmit={open}>
                <Stack gap={5}>
                  <p className={styles.lead}>
                    A store has its own page and up to {FREE_STORE_LIMIT} live listings for sale or
                    swap. It is free, and you run it from your own account.
                  </p>
                  <div className={styles.field}>
                    <span className={styles.label}>Logo</span>
                    <div className={styles.logoRow}>
                      <StoreMark initials={initialsOf(name)} logo={logo?.url} size={64} />
                      <div className={styles.logoButtons}>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => logoInput.current?.click()}
                        >
                          {logo ? 'Change logo' : 'Add logo'}
                        </Button>
                        {logo ? (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              URL.revokeObjectURL(logo.url);
                              setLogo(null);
                            }}
                          >
                            Remove logo
                          </Button>
                        ) : null}
                      </div>
                      <input
                        ref={logoInput}
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) {
                            if (logo) URL.revokeObjectURL(logo.url);
                            setLogo({ file, url: URL.createObjectURL(file) });
                          }
                          event.target.value = '';
                        }}
                      />
                    </div>
                    <span className={styles.hint}>Shows in place of its initials.</span>
                  </div>
                  <Field
                    label="Store name"
                    placeholder="e.g. Avondale Games"
                    maxLength={60}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    error={errorFor('name')}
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
                      className={styles.textarea}
                      rows={3}
                      maxLength={300}
                      placeholder="e.g. Laptops, phones and parts. Swaps welcome."
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                    />
                  </label>
                  <Field
                    label="Opening hours"
                    placeholder="e.g. Mon to Sat, 8am to 5pm"
                    maxLength={80}
                    value={hours}
                    onChange={(event) => setHours(event.target.value)}
                  />
                  <FieldRow>
                    <Field
                      label="Neighbourhood"
                      placeholder="e.g. Avondale"
                      value={area}
                      onChange={(event) => setArea(event.target.value)}
                      error={errorFor('area')}
                    />
                    <div className={styles.town}>
                      <span id={townLabel} className={styles.label}>
                        City or town
                      </span>
                      <Dropdown
                        value={town}
                        options={TOWN_OPTIONS}
                        onChange={setTown}
                        labelledBy={townLabel}
                      />
                    </div>
                  </FieldRow>
                  <StoreCategories value={categories} onChange={setCategories} error={errorFor('categories')} />
                  {/* The form's two choices side by side, inside it. */}
                  <FieldRow>
                    <ButtonLink href="/me" variant="secondary" size="lg" block>
                      Cancel
                    </ButtonLink>
                    <Button type="submit" size="lg" block loading={openStore.isPending}>
                      Open store
                    </Button>
                  </FieldRow>
                </Stack>
              </form>
            </Panel>
          </Stack>
        </SignInGate>
      </ScreenBody>
    </Screen>
  );
}

/** "Kopje Computers" → "KC"; "Samora" → "SA": the store's mark before a
    logo, as the API makes them. Empty while no name is typed. */
function initialsOf(name: string): string {
  const words = name.split(/\s+/).filter((word) => /[a-z0-9]/i.test(word));
  if (!words.length) return '';
  const letters = words.length > 1 ? `${words[0]![0]}${words[1]![0]}` : words[0]!.slice(0, 2);
  return letters.toUpperCase();
}
