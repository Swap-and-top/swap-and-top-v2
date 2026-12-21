'use client';

/**
 * StepBar — where you are in a flow of steps, at the top of the page body.
 *
 * The posting flow keeps the feed's own header, so the site does not change
 * face on the way in; the steps sit under it instead, as circles joined by
 * lines (Hillary's design, 2026-12-08): done steps filled green with a tick,
 * the current one a blue ring with its number, the ones to come a grey ring.
 * Each line fades from the colour of the step before it to the colour of
 * the step after. Each step has its name under it, in its colour, with its
 * circle centred over the name; the first name starts at the left edge, so
 * the bar lines up with the form under it. A step already done is a link
 * back to it.
 *
 * Each step is its own page, so the bar mounts afresh on every move. It
 * remembers the step it last showed and, on mount, draws that one first,
 * then eases to the new one: the line between fills on the way forward and
 * draws back on the way back. Once the step reached has grown, the line on
 * to the next step sweeps in, its blue fading to grey, left to right.
 */

import Link from 'next/link';
import { Fragment, useEffect, useState } from 'react';

import { CheckIcon } from '../icons';
import styles from './StepBar.module.css';

export interface Step {
  label: string;
  /** A page of its own: a step already done links back to it. Without one
      (steps on one page) a done step is just ticked. */
  href?: string;
}

/** The step each flow's bar last showed, keyed by the flow's first page. It
    lives as long as the app does in the tab, so a fresh load starts still. */
const lastShown = new Map<string, number>();

export function StepBar({
  steps,
  current,
  solid = false,
  className,
}: {
  steps: Step[];
  current: number;
  /** Filled circles with white numbers, the step you are on in blue and
      those to come in grey, in place of rings (the new listing flow,
      Hillary, 2026-12-17). */
  solid?: boolean;
  className?: string;
}) {
  const flow = steps[0]?.href ?? steps[0]?.label ?? '';
  const [shown, setShown] = useState(() => lastShown.get(flow) ?? current);
  const [direction, setDirection] = useState<'forward' | 'back'>('forward');
  // Set once the bar has moved, so the sweep plays on a move, never on a
  // fresh load.
  const [moved, setMoved] = useState(false);

  useEffect(() => {
    lastShown.set(flow, current);
    if (shown === current) return;
    setDirection(current > shown ? 'forward' : 'back');
    // Two frames, so the old step is painted before the move begins.
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        setShown(current);
        setMoved(true);
      });
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flow, current]);

  return (
    <nav
      className={[
        styles.bar,
        direction === 'back' ? styles.back : '',
        moved ? styles.moved : '',
        solid ? styles.solid : '',
        className ?? '',
      ]
        .filter(Boolean)
        .join(' ')}
      aria-label={`Step ${current} of ${steps.length}`}
    >
      <ol className={styles.steps}>
        {steps.map((step, index) => {
          const number = index + 1;
          const done = number < shown;
          const here = number === shown;
          const state = done ? styles.done : here ? styles.here : styles.ahead;
          // The step before this one, for the colour its line starts from.
          const before =
            number - 1 < shown ? styles.fromDone : number - 1 === shown ? styles.fromHere : '';

          // The circle sits over the middle of its name. Where the name is
          // wider, a short piece of line on each side of the circle carries
          // the line on to the name's edge, where the line between begins.
          const mark = (
            <>
              <span className={styles.circleRow}>
                <span className={index > 0 ? styles.piece : styles.gap} aria-hidden />
                {/* Both the tick and the number, one faded out, so the
                    change between them can wait for the circle's own. */}
                <span className={styles.circle}>
                  <CheckIcon className={styles.tick} aria-hidden />
                  <span className={styles.number} aria-hidden={done}>
                    {number}
                  </span>
                </span>
                <span
                  className={index < steps.length - 1 ? styles.piece : styles.gap}
                  aria-hidden
                />
              </span>
              <span className={styles.label}>{step.label}</span>
            </>
          );

          return (
            <Fragment key={step.label}>
              {/* The line from the step before to this one: it fades from
                  that step's colour, and fills in this step's colour once
                  the flow has reached it. */}
              {index > 0 ? (
                <li
                  className={[styles.line, before, state, number <= shown ? styles.lineDone : '']
                    .filter(Boolean)
                    .join(' ')}
                  aria-hidden
                />
              ) : null}
              <li className={[styles.step, state].join(' ')}>
                {/* The step itself stays the same element whatever its
                    state, so its circle eases from one state to the next;
                    a done step's way back is a link laid over it. */}
                <span
                  className={styles.stepLink}
                  aria-current={here ? 'step' : undefined}
                  aria-hidden={done && step.href ? true : undefined}
                >
                  {mark}
                </span>
                {done && step.href ? (
                  <Link href={step.href} className={styles.wayBack} aria-label={step.label} />
                ) : null}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}

/** The posting flow's three steps. */
export const POST_STEPS: Step[] = [
  { label: 'Choose', href: '/post' },
  { label: 'Details', href: '/post/details' },
  { label: 'Preview', href: '/post/review' },
];
