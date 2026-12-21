'use client';

/**
 * Photos on a form: the post form and the Store console's stock form.
 *
 * Each photo goes up as soon as it is chosen (shrunk first, lib/photos.ts),
 * shown at once faded with a spinner, then as it is kept. The form saves
 * the addresses; its button waits while any are still going up (`busy`).
 * A photo taken off is deleted at once unless a saved listing holds it
 * (the API checks, DELETE /uploads/photo), so it goes even after a trip to
 * the review step and back; one the listing already had goes when the
 * listing is saved without it.
 *
 * Photos come from the box (several at once) or dropped onto the row from
 * the computer, with a dashed outline while they are held over it.
 *
 * The first photo is the cover, the one on the cards. With two or more,
 * they are put in order by dragging them
 * (a finger or the mouse), as cards are on the staff's Customize my
 * overview: a faded copy follows the pointer, the photo's place turns to a
 * dashed slot that moves to the nearest place, the others making room; let
 * go and it drops there. On the keyboard, the arrow keys on a chosen photo
 * (Hillary, 2026-12-21).
 *
 * The same photo is added once: each is known by a fingerprint of its
 * bytes (whatever its name), and one already added, or going up, is left
 * out with a message.
 */

import { useMutation } from '@tanstack/react-query';
import { useRef, useState, type DragEvent } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { Img, Spinner } from '@snt/ui';
import { CloseIcon, ImageIcon } from '@snt/ui/icons';
import { discardPhoto, uploadPhoto } from '@/lib/photos';
import { randomId } from '@/lib/randomId';
import styles from './PhotoPicker.module.css';

/** The most photos a listing keeps. */
export const MAX_PHOTOS = 8;

/** Each photo added this visit, by its address: its fingerprint. Kept
    outside the form, so a trip to the review step and back keeps it. */
const fingerprints = new Map<string, string>();

/** A fingerprint of a file's bytes: the same photo gives the same one,
    whatever it is called. */
async function fingerprintOf(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  // The browser's own (SHA-256) only exists on a safe address (https, or
  // localhost); a phone on the laptop's network address has none, so
  // there a simple one is worked out from the bytes and the size.
  if (crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  }
  let hash = 0x811c9dc5;
  for (const byte of new Uint8Array(bytes)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193);
  }
  return `${(hash >>> 0).toString(16)}-${bytes.byteLength}`;
}

export interface PhotoPicking {
  photos: string[];
  /** Still going up: a local preview each. */
  pending: { id: string; preview: string }[];
  pick: (files: FileList | File[] | null) => Promise<void>;
  remove: (url: string) => void;
  /** Moves a photo to where another is, the others shifting along. */
  move: (url: string, toUrl: string) => void;
  /** Any still going up: the form waits. */
  busy: boolean;
  /** The most it takes: 8 for a listing's photos, 1 for a swap's photo of
      what it is looking for. */
  max: number;
}

/** The photos of a form, kept by the form (`photos`, `setPhotos`). */
export function usePhotoPicker(
  photos: string[],
  setPhotos: (update: (now: string[]) => string[]) => void,
  max: number = MAX_PHOTOS,
): PhotoPicking {
  const [pending, setPending] = useState<PhotoPicking['pending']>([]);
  /** The fingerprints of the photos still going up. */
  const going = useRef(new Set<string>());
  const upload = useMutation({ mutationFn: uploadPhoto });

  async function pick(files: FileList | File[] | null) {
    let room = max - photos.length - pending.length;
    // Some phones give no type for their own photo formats: let the
    // browser try them.
    const images = Array.from(files ?? []).filter((file) => !file.type || file.type.startsWith('image/'));
    const taken = new Set([
      ...photos.map((url) => fingerprints.get(url)).filter((print): print is string => Boolean(print)),
      ...going.current,
    ]);
    let repeats = 0;
    for (const file of images) {
      if (room <= 0) break;
      const print = await fingerprintOf(file);
      if (taken.has(print)) {
        repeats += 1;
        continue;
      }
      taken.add(print);
      going.current.add(print);
      room -= 1;
      const id = randomId();
      const preview = URL.createObjectURL(file);
      setPending((now) => [...now, { id, preview }]);
      upload
        .mutateAsync(file)
        .then(
          (url) => {
            fingerprints.set(url, print);
            setPhotos((now) => [...now, url]);
          },
          (error: Error) => toast.error(error.message),
        )
        .finally(() => {
          going.current.delete(print);
          setPending((now) => now.filter((each) => each.id !== id));
          URL.revokeObjectURL(preview);
        });
    }
    if (repeats > 0) {
      toast.error(repeats === 1 ? 'You have added that photo already.' : 'You have added some of those photos already.');
    }
  }

  function remove(url: string) {
    fingerprints.delete(url);
    setPhotos((now) => now.filter((each) => each !== url));
    // Refused by the API while a saved listing holds it.
    discardPhoto(url);
  }

  function move(url: string, toUrl: string) {
    setPhotos((now) => {
      const from = now.indexOf(url);
      const to = now.indexOf(toUrl);
      if (from < 0 || to < 0 || from === to) return now;
      const next = [...now];
      next.splice(from, 1);
      next.splice(to, 0, url);
      return next;
    });
  }

  return { photos, pending, pick, remove, move, busy: pending.length > 0, max };
}

/** The row of photos, each with a cross to take it off, and the plus.
    `error`: too few photos, shown in red like a missing text box. */
export function PhotoPicker({ picking, error = false }: { picking: PhotoPicking; error?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const { photos, pending } = picking;
  const { max } = picking;
  const one = max === 1;
  const full = photos.length + pending.length >= max;
  /** Files held over the row, about to be dropped. */
  const [over, setOver] = useState(false);
  const holdsFiles = (event: DragEvent) => Array.from(event.dataTransfer.types).includes('Files');
  /** Each photo's box, to find the place nearest the pointer. */
  const thumbs = useRef(new Map<string, HTMLDivElement>());
  /** A press not yet a drag: where it began, and where on the photo. */
  const press = useRef<{ url: string; pointer: number; x: number; y: number; dx: number; dy: number } | null>(null);
  /** The photo being dragged and where the pointer is: its faded copy is
      drawn there, keeping the spot it was taken by under the pointer. */
  const [drag, setDrag] = useState<{ url: string; x: number; y: number; dx: number; dy: number } | null>(null);
  const dragging = useRef<string | null>(null);
  const ordering = !one && photos.length > 1;

  /** The pointer moving: past a few pixels a press becomes a drag; then
      the slot goes to the photo nearest the pointer. Heard on the whole
      page, as a photo moved in the row loses the pointer's hold. */
  function onMove(event: PointerEvent) {
    const held = press.current;
    if (!held || held.pointer !== event.pointerId) return;
    if (!dragging.current) {
      if (Math.hypot(event.clientX - held.x, event.clientY - held.y) < 4) return;
      dragging.current = held.url;
      document.documentElement.classList.add(styles.grabbing ?? '');
    }
    let nearest: string | null = null;
    let best = Infinity;
    for (const [url, element] of thumbs.current) {
      const box = element.getBoundingClientRect();
      const far = Math.hypot(event.clientX - (box.left + box.width / 2), event.clientY - (box.top + box.height / 2));
      if (far < best) {
        best = far;
        nearest = url;
      }
    }
    if (nearest && nearest !== held.url) picking.move(held.url, nearest);
    setDrag({ url: held.url, x: event.clientX, y: event.clientY, dx: held.dx, dy: held.dy });
  }

  function letGo(event: PointerEvent) {
    if (press.current?.pointer !== event.pointerId) return;
    press.current = null;
    dragging.current = null;
    setDrag(null);
    document.documentElement.classList.remove(styles.grabbing ?? '');
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', letGo);
    window.removeEventListener('pointercancel', letGo);
  }

  return (
    <div
      className={styles.picker}
      onDragOver={(event) => {
        if (!holdsFiles(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = full ? 'none' : 'copy';
        setOver(true);
      }}
      onDragLeave={(event) => {
        // Only on leaving the area itself, not moving between its parts.
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={(event) => {
        if (!holdsFiles(event)) return;
        event.preventDefault();
        setOver(false);
        if (!full) void picking.pick(Array.from(event.dataTransfer.files));
      }}
    >
      {/* Where photos go: a dashed box with a plus, saying they can be
          dragged in, or tapped to choose. Full at 8. */}
      <button
        type="button"
        className={[styles.drop, error && !over ? styles.dropError : '', over ? styles.over : ''].filter(Boolean).join(' ')}
        onClick={() => input.current?.click()}
        disabled={full}
      >
        {/* The dashed edge, drawn, so its dashes can be longer and
            thicker than a dashed border's. */}
        <svg className={styles.dashes} aria-hidden>
          <rect width="100%" height="100%" rx="12.75" />
        </svg>
        <span className={styles.dropPlus} aria-hidden>
          <ImageIcon size={22} />
        </span>
        {full ? (
          <span className={styles.dropTitle}>
            {one ? 'Photo added' : `${max} photos added, the most a listing takes`}
          </span>
        ) : one ? (
          <>
            <span className={[styles.dropTitle, styles.onComputer].join(' ')}>Drag a photo here, or click to choose</span>
            <span className={[styles.dropTitle, styles.onPhone].join(' ')}>Tap to add a photo</span>
          </>
        ) : (
          <>
            <span className={[styles.dropTitle, styles.onComputer].join(' ')}>Drag photos here, or click to choose</span>
            <span className={[styles.dropTitle, styles.onPhone].join(' ')}>Tap to add photos</span>
            <span className={styles.dropHint}>Up to {max} photos</span>
          </>
        )}
      </button>
      {photos.length || pending.length ? (
        <div className={styles.photos}>
          {photos.map((url, index) => (
            <div
              key={url}
              ref={(element) => {
                if (element) thumbs.current.set(url, element);
                else thumbs.current.delete(url);
              }}
              className={[
                styles.thumb,
                ordering ? styles.movable : '',
                drag?.url === url ? styles.slot : '',
              ]
                .filter(Boolean)
                .join(' ')}
              // The arrow keys move a chosen photo along, for a keyboard.
              tabIndex={ordering ? 0 : undefined}
              aria-label={ordering ? `Photo ${index + 1} of ${photos.length}` : undefined}
              onKeyDown={(event) => {
                if (!ordering) return;
                const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
                const to = photos[index + step];
                if (!step || !to) return;
                event.preventDefault();
                picking.move(url, to);
              }}
              onPointerDown={(event) => {
                if (!ordering || event.button !== 0) return;
                // The cross takes it off; it is not a hold.
                if ((event.target as Element).closest('button')) return;
                event.preventDefault();
                const box = event.currentTarget.getBoundingClientRect();
                press.current = {
                  url,
                  pointer: event.pointerId,
                  x: event.clientX,
                  y: event.clientY,
                  dx: event.clientX - box.left,
                  dy: event.clientY - box.top,
                };
                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', letGo);
                window.addEventListener('pointercancel', letGo);
              }}
            >
              <Img src={url} alt={`Photo ${index + 1}`} className={styles.photo} draggable={false} />
              <button
                type="button"
                aria-label={`Remove photo ${index + 1}`}
                className={styles.remove}
                onClick={() => picking.remove(url)}
              >
                <CloseIcon size={12} weight={2.4} />
              </button>
            </div>
          ))}
          {pending.map(({ id, preview }) => (
            <div key={id} className={styles.thumb} aria-busy>
              {/* The photo as chosen, faded, until it is kept. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview} alt="" className={[styles.photo, styles.going].join(' ')} />
              <span className={styles.spinner}>
                <Spinner size={20} label="Adding photo" />
              </span>
            </div>
          ))}
        </div>
      ) : null}
      {ordering ? <p className={styles.orderHint}>Drag to reorder</p> : null}
      {/* The faded copy that follows the pointer, over everything (in the
          sheet's own dialog when the form is in one). */}
      {drag
        ? createPortal(
            <div
              className={styles.ghost}
              style={{ left: drag.x - drag.dx, top: drag.y - drag.dy }}
              aria-hidden
            >
              <Img src={drag.url} alt="" className={styles.photo} draggable={false} />
            </div>,
            thumbs.current.get(drag.url)?.closest('dialog') ?? document.body,
          )
        : null}
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple={!one}
        hidden
        onChange={(event) => {
          // Copied first: emptying the box below empties the list too.
          const files = Array.from(event.target.files ?? []);
          void picking.pick(files);
          event.target.value = '';
        }}
      />
    </div>
  );
}
