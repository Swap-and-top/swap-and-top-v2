/**
 * The way back at the foot of a page ("Back to my profile", "Back to My
 * stores"): a small outlined button, centred, so it weighs less than the
 * page's own buttons. One look everywhere it is used.
 */

import type { ReactNode } from 'react';
import { ButtonLink } from '@snt/ui';
import styles from './BackButton.module.css';

export function BackButton({
  href,
  children,
  beside,
}: {
  href: string;
  children: ReactNode;
  /** Another small button next to it (the slow pages one, on Me). */
  beside?: ReactNode;
}) {
  return (
    <div className={styles.back}>
      <ButtonLink href={href} variant="secondary" size="sm">
        {children}
      </ButtonLink>
      {beside}
    </div>
  );
}
