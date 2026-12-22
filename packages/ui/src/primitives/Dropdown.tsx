'use client';

/**
 * Dropdown — a choice of one from a list, drawn in the app's own style rather
 * than the browser's: a pill like the text boxes, with a blue chevron set in
 * from its end, opening a white list under it.
 *
 * Behaves like a select: click or Enter/Space opens it; the arrow keys move
 * through the options (Home and End to the first and last), the list
 * scrolling to keep the one lit in view, and Enter picks one; Escape, Tab or
 * a click elsewhere closes it. Opened with a click, the keys still reach it:
 * Safari gives a clicked button no focus, so it takes it. It is a button and
 * a listbox to a screen reader, which is told the option lit.
 *
 * The list drops down out of the pill as it opens and folds back up into it
 * as it closes, at the same pace as the app's sheets.
 */

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { CheckIcon, ChevronRightIcon } from '../icons';
import styles from './Dropdown.module.css';

export interface DropdownOption<T extends string> {
  value: T;
  label: string;
  /** A second, quieter line, e.g. "Your listing · Good". */
  note?: string;
  /** A count, after the label in a small round, as on the app's tabs. */
  count?: number;
}

export function Dropdown<T extends string>({
  value,
  options,
  onChange,
  labelledBy,
  placeholder = 'Choose',
  className,
}: {
  value: T | undefined;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
  /** The id of the visible label it belongs to. */
  labelledBy?: string;
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  /** Folding back up: still on screen until it has gone. */
  const [closing, setClosing] = useState(false);
  const closeTimer = useRef<number | undefined>(undefined);

  /** Folds the list back up into the pill, then takes it away. */
  function close() {
    if (!open || closing) return;
    setClosing(true);
    // In case the end of the fold is never reported.
    closeTimer.current = window.setTimeout(finishClose, 500);
  }

  function finishClose() {
    window.clearTimeout(closeTimer.current);
    setClosing(false);
    setOpen(false);
  }
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  /** Where the open list sits on the screen, and what it is put in. */
  const [place, setPlace] = useState<{
    top?: number;
    bottom?: number;
    right: number;
    width: number;
    into: Element;
  } | null>(null);

  // The list floats over everything, under the pill (above it when there
  // is no room below), so no card or sheet it sits in clips it or scrolls
  // to show it (Hillary, 2026-12-22). In a sheet it goes in the sheet's
  // dialog, which is in front of the page.
  useLayoutEffect(() => {
    if (!open || !button.current) {
      setPlace(null);
      return;
    }
    const at = button.current.getBoundingClientRect();
    const into = button.current.closest('dialog') ?? document.body;
    const gap = 6;
    const roomBelow = window.innerHeight - at.bottom;
    const above = roomBelow < 260 && at.top > roomBelow;
    setPlace({
      ...(above ? { bottom: window.innerHeight - at.top + gap } : { top: at.bottom + gap }),
      right: Math.max(8, window.innerWidth - at.right),
      width: at.width,
      into,
    });
  }, [open]);
  const listId = useId();
  const optionId = (index: number) => `${listId}-${index}`;

  const chosen = options.find((option) => option.value === value);

  // The option lit by the keys stays in view in a long list.
  useEffect(() => {
    if (!open) return;
    document.getElementById(optionId(active))?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  // A click anywhere else closes it.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!root.current?.contains(target) && !list.current?.contains(target)) close();
    };
    // Floating, it would be left behind by a scroll or a resize: it closes.
    const onScroll = (event: Event) => {
      if (!list.current?.contains(event.target as Node)) close();
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  function openList() {
    setActive(Math.max(0, options.findIndex((option) => option.value === value)));
    window.clearTimeout(closeTimer.current);
    setClosing(false);
    setOpen(true);
    // Opened by a click, the keys must still come here (Safari gives a
    // clicked button no focus).
    button.current?.focus();
  }

  function pick(index: number) {
    const option = options[index];
    if (option) onChange(option.value);
    close();
    button.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault();
        openList();
      }
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((index) => Math.min(options.length - 1, index + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => Math.max(0, index - 1));
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActive(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setActive(options.length - 1);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      pick(active);
    } else if (event.key === 'Escape') {
      // Close the list, not the sheet it sits in.
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === 'Tab') {
      close();
    }
  }

  return (
    <div ref={root} className={styles.root}>
      <button
        ref={button}
        type="button"
        className={[
          styles.trigger,
          open && !closing ? styles.triggerOpen : '',
          className ?? '',
        ]
          .filter(Boolean)
          .join(' ')}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? optionId(active) : undefined}
        aria-labelledby={labelledBy}
        onClick={() => (open && !closing ? close() : openList())}
        onKeyDown={onKeyDown}
      >
        {/* An empty value — "Not stated" — is shown pale, as nothing chosen. */}
        <span
          className={chosen && chosen.value !== '' ? styles.value : styles.placeholder}
        >
          {chosen?.label ?? placeholder}
          {chosen?.count !== undefined ? <span className={styles.count}>{chosen.count}</span> : null}
        </span>
        <ChevronRightIcon size={16} weight={2.2} className={styles.chevron} />
      </button>

      {open && place ? createPortal(
        // The rounded card stays still; the list scrolls inside it, so its
        // corners stay round and the scrollbar sits within them.
        <div
          ref={list}
          className={[styles.list, closing ? styles.listClosing : '']
            .filter(Boolean)
            .join(' ')}
          style={{ top: place.top, bottom: place.bottom, right: place.right, minWidth: place.width }}
          onAnimationEnd={(event) => {
            if (closing && event.target === event.currentTarget) finishClose();
          }}
        >
          <ul id={listId} role="listbox" aria-labelledby={labelledBy} className={styles.scroll}>
            {options.map((option, index) => {
              const selected = option.value === value;
              return (
                <li
                  key={option.value}
                  id={optionId(index)}
                  role="option"
                  aria-selected={selected}
                  className={[
                    styles.option,
                    index === active ? styles.optionActive : '',
                    selected ? styles.optionSelected : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onPointerEnter={() => setActive(index)}
                  // A mouse press keeps the focus on the pill. A finger's
                  // is left alone, so dragging scrolls the list (Hillary,
                  // 2026-11-03): only a tap, not a drag, then picks.
                  onPointerDown={(event) => {
                    if (event.pointerType === 'mouse') event.preventDefault();
                  }}
                  onClick={() => pick(index)}
                >
                  <span className={styles.optionText}>
                    <span className={styles.optionLabel}>
                      {option.label}
                      {option.count !== undefined ? (
                        <span className={styles.count}>{option.count}</span>
                      ) : null}
                    </span>
                    {option.note ? (
                      <span className={styles.note}>{option.note}</span>
                    ) : null}
                  </span>
                  {selected ? <CheckIcon size={14} weight={2.6} /> : null}
                </li>
              );
            })}
          </ul>
        </div>,
        place.into,
      ) : null}
    </div>
  );
}
