'use client';

/**
 * Hands the shared header the search for its bar from 768px up, so every
 * page with the header has it (HeaderSearch in @snt/ui). In the root
 * layout. The results page passes its own, showing the search on screen.
 */

import type { ReactNode } from 'react';
import { HeaderSearchContext } from '@snt/ui';
import { SearchEntry } from './SearchEntry';

const SEARCH = <SearchEntry inHeader />;

export function HeaderSearchProvider({ children }: { children: ReactNode }) {
  return <HeaderSearchContext.Provider value={SEARCH}>{children}</HeaderSearchContext.Provider>;
}
