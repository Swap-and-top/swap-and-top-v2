'use client';

/**
 * Form fields.
 *
 * Every input has a real `<label>` tied to it by id — including the ones the
 * wireframes draw with only a placeholder, where the label is visually hidden
 * rather than absent. A password box has the sign in page's eye at its end,
 * to show or hide what is typed.
 */

import { useId, useState } from 'react';
import type { InputHTMLAttributes, ReactNode } from 'react';
import { EyeClosed, EyeOpen } from './PasswordEye';
import styles from './Field.module.css';

export interface FieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label: string;
  /** Hides the label visually but keeps it for screen readers. */
  hideLabel?: boolean;
  /** Sentence-case helper line under the label. */
  hint?: string;
  size?: 'sm' | 'md';
  /** Display face and larger type, for a cash amount. */
  strong?: boolean;
  /** Pill shape, for a header search box. */
  pill?: boolean;
  /** Filled background, for a search box on a white header. */
  filled?: boolean;
  /** What is missing or wrong: the box turns red and this shows under it. */
  error?: string;
  className?: string;
}

export function Field({
  label,
  hideLabel = false,
  hint,
  size = 'md',
  strong = false,
  pill = false,
  filled = false,
  error,
  className,
  ...rest
}: FieldProps) {
  // An id given (to jump to the box from a link) is used for the label too.
  const auto = useId();
  const id = rest.id ?? auto;
  const password = rest.type === 'password';
  /** A password box's eye: whether what is typed is on show. */
  const [shown, setShown] = useState(false);

  const input = (
    <input
      id={id}
      className={[
        styles.input,
        size === 'sm' ? styles.inputSm : '',
        strong ? styles.inputStrong : '',
        pill ? styles.inputPill : '',
        filled ? styles.inputFilled : '',
        password ? styles.inputPassword : '',
        error ? styles.inputError : '',
      ]
        .filter(Boolean)
        .join(' ')}
      aria-invalid={error ? true : undefined}
      {...rest}
      type={password && shown ? 'text' : rest.type}
    />
  );

  return (
    <div className={[styles.field, className ?? ''].filter(Boolean).join(' ')}>
      <label
        htmlFor={id}
        className={hideLabel ? 'snt-visually-hidden' : styles.label}
      >
        {label}
        {hint ? <span className={styles.hint}>{hint}</span> : null}
      </label>
      {password ? (
        <span className={styles.passwordBox}>
          {input}
          <button
            type="button"
            className={styles.eye}
            aria-label={shown ? 'Hide password' : 'Show password'}
            onClick={() => setShown((now) => !now)}
          >
            {shown ? <EyeClosed /> : <EyeOpen />}
          </button>
        </span>
      ) : (
        input
      )}
      {error ? <span className={styles.error}>{error}</span> : null}
    </div>
  );
}

/** Two or more fields side by side. */
export function FieldRow({ children }: { children: ReactNode }) {
  return <div className={styles.row}>{children}</div>;
}

export function CheckboxField({
  label,
  checked,
  onChange,
  divided = false,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Separated from the group above by a rule. */
  divided?: boolean;
}) {
  const id = useId();

  return (
    <div
      className={[styles.checkRow, divided ? styles.checkRowDivided : '']
        .filter(Boolean)
        .join(' ')}
    >
      <input
        id={id}
        type="checkbox"
        className={styles.checkbox}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <label htmlFor={id} className={styles.checkLabel}>
        {label}
      </label>
    </div>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

/**
 * Segmented control. Used for the swap cash direction, where the three states
 * must all be visible — a dropdown would hide the choice that explains the flow.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div className={styles.segmented} role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          className={[
            styles.segment,
            option.value === value ? styles.segmentActive : '',
          ]
            .filter(Boolean)
            .join(' ')}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
