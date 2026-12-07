'use client';

/**
 * The search in the header's bar, from 768px up. The shared header cannot
 * know the web app's search, so the app hands it in (HeaderSearchProvider
 * in its root layout) and every page with the header has it. A page can
 * pass its own instead, as the results page does with the search on screen
 * (AppHeader's `search`). Below 768px it is not shown: the search sits
 * under the header there.
 */

import { createContext, useContext, type ReactNode } from 'react';
import styles from './Headers.module.css';

export const HeaderSearchContext = createContext<ReactNode>(null);

export function HeaderSearchSlot({ search }: { search?: ReactNode }) {
  const shared = useContext(HeaderSearchContext);
  const shown = search ?? shared;
  if (!shown) return null;
  return <div className={styles.search}>{shown}</div>;
}
