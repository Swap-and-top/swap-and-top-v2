'use client';

/**
 * PhotoCrop: a profile photo placed in a round frame, our own (Hillary,
 * 2026-12-22, in place of version 1's library, which looked dated). The
 * frame stays still in the middle; the photo moves under it. Drag to move,
 * pinch or the slider (or a mouse wheel) to zoom. The photo always covers
 * the whole circle, so the crop is never empty at an edge.
 *
 * `checkPhoto` says whether a file chosen can be cropped at all, and
 * `cropToFile` makes the square photo the circle shows.
 */

import { useRef, useState, type PointerEvent as ReactPointerEvent, type WheelEvent } from 'react';
import { PlusIcon } from '@snt/ui/icons';
import styles from './PhotoCrop.module.css';

/** The frame's size on screen, in pixels. */
const FRAME = 280;
/** As far in as the slider goes: four times the photo's fitted size. */
const MAX_ZOOM = 4;
/** The photo saved: a square this many pixels a side, at most. */
const OUT_SIDE = 512;

/** What a photo must be to be cropped (Hillary, 2026-12-22). */
const LIMITS = {
  /** Its shorter side, at least: smaller looks blurry in the circle. */
  minSide: 200,
  /** Its longer side over its shorter, at most: a long screenshot or a
      panorama would leave only a thin slice in the circle. */
  maxRatio: 3,
  /** The file, at most: bigger can freeze an older phone. */
  maxBytes: 20 * 1024 * 1024,
};

/**
 * Reads a chosen file and checks it against the limits. Answers the photo
 * to crop (as a data address) and its size, or the short reason it cannot
 * be used, for a toast.
 */
export function checkPhoto(
  file: File,
): Promise<{ src: string; width: number; height: number } | { problem: string }> {
  if (!file.type.startsWith('image/')) return Promise.resolve({ problem: 'Choose a photo.' });
  if (file.size > LIMITS.maxBytes) return Promise.resolve({ problem: 'Choose a photo under 20 MB.' });
  return new Promise((done) => {
    const reader = new FileReader();
    reader.addEventListener('error', () => done({ problem: 'That photo could not be opened.' }));
    reader.addEventListener('load', () => {
      const src = reader.result?.toString() ?? '';
      const image = new Image();
      image.addEventListener('error', () =>
        done({ problem: 'That photo could not be opened. Try a JPG or PNG.' }),
      );
      image.addEventListener('load', () => {
        const width = image.naturalWidth;
        const height = image.naturalHeight;
        const short = Math.min(width, height);
        const long = Math.max(width, height);
        if (short < LIMITS.minSide) done({ problem: 'Choose a bigger photo.' });
        else if (long / short > LIMITS.maxRatio) done({ problem: 'That photo is too long and thin.' });
        else done({ src, width, height });
      });
      image.src = src;
    });
    reader.readAsDataURL(file);
  });
}

/** Where the photo sits: its top left corner in the frame, and the zoom. */
interface Place {
  x: number;
  y: number;
  zoom: number;
}

export interface PhotoCropHandle {
  /** The square photo inside the circle, as a JPEG file. */
  toFile: () => Promise<File>;
}

export function PhotoCrop({
  src,
  width,
  height,
  cropRef,
}: {
  src: string;
  width: number;
  height: number;
  /** Filled with what Apply calls. */
  cropRef: { current: PhotoCropHandle | null };
}) {
  /** At zoom 1 the photo's shorter side just fills the frame. */
  const fit = FRAME / Math.min(width, height);
  const [place, setPlace] = useState<Place>(() => ({
    x: (FRAME - width * fit) / 2,
    y: (FRAME - height * fit) / 2,
    zoom: 1,
  }));
  const image = useRef<HTMLImageElement>(null);
  /** The fingers (or mouse) down on the frame, where each is now. */
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const [dragging, setDragging] = useState(false);

  /** Kept so the photo always covers the whole frame. */
  function clamp(next: Place): Place {
    const zoom = Math.min(MAX_ZOOM, Math.max(1, next.zoom));
    const shownW = width * fit * zoom;
    const shownH = height * fit * zoom;
    return {
      zoom,
      x: Math.min(0, Math.max(FRAME - shownW, next.x)),
      y: Math.min(0, Math.max(FRAME - shownH, next.y)),
    };
  }

  /** Zooms to `zoom`, keeping the point (px, py) of the frame still. */
  function zoomAt(current: Place, zoom: number, px: number, py: number): Place {
    const to = Math.min(MAX_ZOOM, Math.max(1, zoom));
    const k = to / current.zoom;
    return clamp({ zoom: to, x: px - (px - current.x) * k, y: py - (py - current.y) * k });
  }

  cropRef.current = {
    toFile: async () => {
      const shown = image.current;
      if (!shown) throw new Error('The photo is not ready yet.');
      const scale = fit * place.zoom;
      const sourceSide = FRAME / scale;
      const side = Math.round(Math.min(OUT_SIDE, sourceSide));
      const canvas = document.createElement('canvas');
      canvas.width = side;
      canvas.height = side;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('This browser could not crop the photo.');
      // A see through photo (a PNG) on white, not the black a JPEG gives it.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, side, side);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(shown, -place.x / scale, -place.y / scale, sourceSide, sourceSide, 0, 0, side, side);
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.9));
      if (!blob) throw new Error('This browser could not crop the photo.');
      return new File([blob], 'photo.jpg', { type: 'image/jpeg' });
    },
  };

  /** A point of the page, in the frame's own pixels. */
  function inFrame(event: { clientX: number; clientY: number }, frame: Element) {
    const box = frame.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  function onDown(event: ReactPointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, inFrame(event, event.currentTarget));
    setDragging(true);
  }

  function onMove(event: ReactPointerEvent<HTMLDivElement>) {
    const before = pointers.current.get(event.pointerId);
    if (!before) return;
    const now = inFrame(event, event.currentTarget);
    const others = [...pointers.current.entries()].filter(([id]) => id !== event.pointerId);
    if (others.length === 0) {
      // One finger or the mouse: the photo follows it.
      setPlace((current) => clamp({ ...current, x: current.x + now.x - before.x, y: current.y + now.y - before.y }));
    } else {
      // Two fingers: zoom by how far apart they have moved, about the
      // point between them.
      const other = others[0]![1];
      const apart = (a: { x: number; y: number }) => Math.hypot(a.x - other.x, a.y - other.y);
      const was = apart(before);
      if (was > 0) {
        const k = apart(now) / was;
        setPlace((current) =>
          zoomAt(current, current.zoom * k, (now.x + other.x) / 2, (now.y + other.y) / 2),
        );
      }
    }
    pointers.current.set(event.pointerId, now);
  }

  function onUp(event: ReactPointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size === 0) setDragging(false);
  }

  function onWheel(event: WheelEvent<HTMLDivElement>) {
    const at = inFrame(event, event.currentTarget);
    setPlace((current) => zoomAt(current, current.zoom * Math.exp(-event.deltaY / 400), at.x, at.y));
  }

  return (
    <div className={styles.crop}>
      <div
        className={[styles.frame, dragging ? styles.dragging : ''].filter(Boolean).join(' ')}
        style={{ width: FRAME, height: FRAME }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onWheel={onWheel}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={image}
          src={src}
          alt=""
          draggable={false}
          className={styles.photo}
          style={{
            width: width * fit * place.zoom,
            height: height * fit * place.zoom,
            transform: `translate(${place.x}px, ${place.y}px)`,
          }}
        />
        {/* The circle: clear inside, the rest softly dimmed. */}
        <span className={styles.circle} aria-hidden="true" />
      </div>

      <div className={styles.zoom}>
        <span className={styles.minus} aria-hidden="true" />
        <input
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={place.zoom}
          aria-label="Zoom"
          className={styles.slider}
          style={{ ['--filled' as string]: `${((place.zoom - 1) / (MAX_ZOOM - 1)) * 100}%` }}
          onChange={(event) =>
            setPlace((current) => zoomAt(current, Number(event.target.value), FRAME / 2, FRAME / 2))
          }
        />
        <PlusIcon size={18} className={styles.plus} />
      </div>
      <p className={styles.hint}>Drag to move</p>
    </div>
  );
}
