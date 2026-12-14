/**
 * SpecGrid — the specification table.
 *
 * `specRowsFor` turns an Item into rows in a category-aware order, so a laptop
 * leads with its processor and a phone leads with its storage. Empty values are
 * dropped rather than shown blank.
 */

import type { Item } from '@snt/core';
import { CONDITION_LABELS } from '@snt/core';
import styles from './SpecGrid.module.css';

export interface SpecRow {
  label: string;
  value: string;
  /** Spans the full width. Use it for defects and other prose. */
  wide?: boolean;
}

export function SpecGrid({ rows }: { rows: SpecRow[] }) {
  if (rows.length === 0) return null;

  return (
    <dl className={styles.grid}>
      {rows.map((row) => (
        <div
          key={row.label}
          className={[styles.cell, row.wide ? styles.wide : '']
            .filter(Boolean)
            .join(' ')}
        >
          <dt className={styles.label}>{row.label}</dt>
          <dd className={styles.value}>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One detail a category asks for: its key, its label, and an example. */
export interface SpecField {
  key: keyof Item['specs'];
  label: string;
  /** A real example, shown faintly in the empty box on the post form. */
  example: string;
  /** May be left empty on the post form; the rest must be filled in
      before Next (Hillary, 2026-11-06). */
  optional?: true;
  /** Put after a bare number when the box is left: "512" → "512GB". */
  unit?: 'GB';
}

/**
 * A detail as typed, with its unit added when it is a bare number ("512"
 * → "512GB", "8" → "8GB"), so the poster sees what buyers will; anything
 * with a unit or words ("1TB", "512 gb", "256GB SSD") is left as it is
 * (Hillary, 2026-11-06). Used when a box is left.
 */
export function withUnit(field: SpecField, value: string): string {
  const typed = value.trim();
  return field.unit && /^\d+(\.\d+)?$/.test(typed) ? `${typed}${field.unit}` : value;
}

/**
 * Which specs matter, and in which order, per category: what a listing
 * shows, what the post form asks for, and what search filters by. Other
 * has none: it is described in words instead.
 */
const ORDER: Record<string, SpecField[]> = {
  laptops: [
    { key: 'processor', label: 'Processor', example: 'Core i5-8250U' },
    { key: 'ram', label: 'RAM', example: '16GB', unit: 'GB' },
    { key: 'storage', label: 'Storage', example: '256GB SSD', unit: 'GB' },
    { key: 'graphics', label: 'Graphics', example: 'Integrated', optional: true },
    { key: 'screen', label: 'Screen', example: '14in 1080p', optional: true },
    { key: 'battery', label: 'Battery', example: 'Holds 4h' },
  ],
  desktops: [
    { key: 'processor', label: 'Processor', example: 'Core i7-8700' },
    { key: 'ram', label: 'RAM', example: '16GB', unit: 'GB' },
    { key: 'storage', label: 'Storage', example: '512GB SSD', unit: 'GB' },
    { key: 'graphics', label: 'Graphics', example: 'GTX 1660', optional: true },
    { key: 'formFactor', label: 'Form factor', example: 'Tower', optional: true },
  ],
  phones: [
    { key: 'storage', label: 'Storage', example: '128GB', unit: 'GB' },
    { key: 'ram', label: 'RAM', example: '6GB', optional: true, unit: 'GB' },
    { key: 'battery', label: 'Battery', example: '89% health' },
    { key: 'colour', label: 'Colour', example: 'Black' },
  ],
  consoles: [
    { key: 'storage', label: 'Storage', example: '1TB', unit: 'GB' },
    { key: 'controllers', label: 'Controllers', example: '2', optional: true },
  ],
  parts: [
    { key: 'partType', label: 'Type', example: 'RAM' },
    { key: 'capacity', label: 'Capacity', example: '8GB', optional: true },
  ],
  accessories: [{ key: 'colour', label: 'Colour', example: 'White', optional: true }],
  other: [],
};

/** The details a category asks for, in order. */
export function specFieldsFor(category: Item['category']): SpecField[] {
  return ORDER[category] ?? [];
}

/**
 * Words the poster typed (details, defects, accessories) take a row of
 * their own only when long; a short note ("Box and cable") sits beside
 * another, as the other details do (Hillary, 2026-12-09).
 */
const SHORT_NOTE = 20;
const isLong = (value: string) => value.trim().length > SHORT_NOTE;

/** "2 Controllers" under the label Controllers reads "2": the label says
    the rest (Hillary, 2026-12-10). */
function withoutLabel(value: string, label: string): string {
  const stem = label.toLowerCase().replace(/s$/, '');
  const match = value.trim().match(new RegExp(`^(.+?)\\s+${stem}s?$`, 'i'));
  return match?.[1] ?? value;
}

export function specRowsFor(item: Item): SpecRow[] {
  const rows: SpecRow[] = [];

  for (const { key, label } of ORDER[item.category] ?? []) {
    const value = item.specs[key];
    if (value) rows.push({ label, value: withoutLabel(value, label) });
  }

  if (item.condition) {
    rows.push({ label: 'Condition', value: CONDITION_LABELS[item.condition] });
  }

  /** Something in Other is described in words, a row of its own. */
  if (item.specs.details) {
    rows.push({ label: 'Details', value: item.specs.details, wide: isLong(item.specs.details) });
  }

  /** Defects are surfaced, never buried. Hiding flaws produces failed meetings. */
  if (item.defects) {
    rows.push({ label: 'Defects noted', value: item.defects, wide: isLong(item.defects) });
  }

  if (item.accessories) {
    rows.push({ label: 'Accessories', value: item.accessories, wide: isLong(item.accessories) });
  }

  return rows;
}

/**
 * The specs part of a card's spec line, e.g. ["Core i5", "16GB RAM",
 * "256GB SSD"] — the wording the design uses.
 *
 * At most three, because a card gets one line. Processor loses its part number
 * and memory its generation; the detail screen shows both in full.
 */
export function specParts(
  item: Pick<Item, 'category' | 'specs'>,
  limit = 3,
): string[] {
  /** "Core i5-8250U" → "Core i5". A card has no room for a part number. */
  const shortCpu = (value: string) => value.split('-')[0] ?? value;

  /** "16GB DDR4" → "16GB RAM". The generation belongs on the detail screen. */
  const shortMem = (value: string) =>
    `${value.replace(/\s+(DDR\d|LPDDR\d)\b.*$/i, '')} RAM`;

  const candidates: (string | undefined)[] =
    item.category === 'phones'
      ? [item.specs.storage, item.specs.ram ? shortMem(item.specs.ram) : undefined]
      : item.category === 'parts'
        ? [item.specs.partType, item.specs.capacity]
        : [
            item.specs.processor ? shortCpu(item.specs.processor) : undefined,
            item.specs.ram ? shortMem(item.specs.ram) : undefined,
            item.specs.storage,
          ];

  return candidates.filter((part): part is string => Boolean(part)).slice(0, limit);
}

/**
 * The single spec line on a card, e.g.
 * "Lenovo ThinkPad T480 · Core i5 · 16GB RAM · 256GB SSD".
 */
export function specSummary(item: Item, limit = 3): string {
  return [item.name, ...specParts(item, limit)].join(' · ');
}
