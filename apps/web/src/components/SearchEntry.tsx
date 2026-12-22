'use client';

/**
 * SearchEntry — the search bar, and the search panel that drops from it.
 *
 * The bar is the field: it stays exactly where it is and looks as it does,
 * and you type straight into it. Activating it only adds a border and a close
 * cross at its right end, opposite the search icon. Nothing at or above the
 * bar moves — the header stays as it is.
 *
 * What changes is everything beneath: a panel slides down from just under the
 * bar and covers the rest of the screen. As you type it shows the first few
 * matching listings under a heading that names the search, with a "Filters"
 * button beside it that opens category, listing type and price. Search terms
 * to try float right under the bar like a tooltip, over the panel rather than
 * taking room in it.
 * Before anything is typed it shows the latest listings, so it is never blank.
 *
 * From 768px up the filters are not behind that button: they are a card
 * down the left, over where the feed has its categories, and the results
 * are on the right, under the bar (FilterSide). The panel's background
 * comes down from behind the bar and covers the rest of the page.
 *
 * Only "View all results", a suggested term or Enter goes to the results
 * page. Tapping a listing opens that listing. Escape, the cross or a tap on
 * the header puts everything back: the panel slides back up into the bar. The
 * cross also empties the bar.
 */

import { useRouter } from 'next/navigation';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  CATEGORY_LABELS,
  useLiveListings,
  type Category,
  type SearchCategory,
  type TypeFilter,
} from '@snt/core';
import { CompactListingRow, startPageLoad } from '@snt/ui';
import { CloseIcon, SearchIcon } from '@snt/ui/icons';
import {
  QuotedQuery,
  SearchFilters,
  type SearchFilterValues,
} from './SearchFilters';
import { FilterSide } from './FilterSide';
import { publicGet, publicSend } from '@/lib/query';
import type { SearchPage } from '@/lib/feedPage';
import { MAX_QUERY, searchHref } from './searchParams';
import styles from './SearchEntry.module.css';

const PLACEHOLDER = 'Search phone, laptops, consoles, parts, accessories';

/** Listings shown in the panel — a preview; the results page has them all. */
const PREVIEW = 5;

/**
 * Space between the bar and the panel: just enough for the bar's border, so
 * the floating suggestions can hang close under it. The panel pads its own
 * top to keep its contents where they were.
 */
const GAP = 6;

export function SearchEntry({
  query: currentQuery = '',
  category: currentCategory = 'all',
  type: currentType = 'all',
  min: currentMin = '',
  max: currentMax = '',
  inHeader = false,
}: {
  /**
   * In the header's bar, from 768px up (HeaderSearchProvider): no panel.
   * The page stays as it is and the suggestions show under the bar as you
   * type; one of them, or Enter, opens the results page (Hillary,
   * 2026-12-07). Without it, the bar under the header with its panel,
   * shown only below 768px.
   */
  inHeader?: boolean;
  /** The search already on screen, on the results page. Shown in the bar. */
  query?: string;
  category?: SearchCategory;
  type?: TypeFilter;
  min?: string;
  max?: string;
}) {
  const router = useRouter();
  const bar = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  /** The filters down the left, from 768px up. */
  const side = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  /** Sliding back up: still on screen, but the bar is already at rest. */
  const [closing, setClosing] = useState(false);
  /** What the panel was showing when it began to close, held while it goes. */
  const leaving = useRef('');
  const [query, setQuery] = useState(currentQuery);
  const [filters, setFilters] = useState<SearchFilterValues>({
    category: currentCategory,
    type: currentType,
    min: currentMin,
    max: currentMax,
  });
  /** Where the panel starts: the foot of the header, behind the bar. */
  const [top, setTop] = useState(0);
  /** From there to just under the bar, where what is in it starts. */
  const [inset, setInset] = useState(0);
  /** Where the bar's top is: the filters down the left start level with it. */
  const [barTop, setBarTop] = useState(0);

  function activate() {
    if (open && !closing) return;
    // Tapped again while it was sliding away: it comes straight back.
    setClosing(false);
    if (open) return;
    setFilters({
      category: currentCategory,
      type: currentType,
      min: currentMin,
      max: currentMax,
    });
    setOpen(true);
  }

  /**
   * Put everything back: the bar as it was at once, and the panel slides up
   * into it. The page beneath is uncovered once the panel has gone.
   */
  function close({ clear = false }: { clear?: boolean } = {}) {
    leaving.current = query.trim();
    // In the header there is no panel to see out: the bar is at rest at once.
    if (inHeader) setOpen(false);
    else setClosing(true);
    // The cross empties the bar. Escape or a tap outside only backs out, so
    // the bar goes back to the search already on screen, if there is one.
    setQuery(clear ? '' : currentQuery);
    input.current?.blur();
  }

  /** Gone with no slide — the page is changing under it anyway. */
  function dismiss() {
    setOpen(false);
    setClosing(false);
  }

  // Measure before paint, so the panel never appears in the wrong place.
  useLayoutEffect(() => {
    if (!open || inHeader) return;
    const measure = () => {
      const rect = bar.current?.getBoundingClientRect();
      if (rect) {
        // The header's foot: the band's 16px above the bar.
        const from = Math.max(0, rect.top - 16);
        setTop(from);
        setInset(rect.bottom + GAP - from);
        setBarTop(rect.top);
      }
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [open, inHeader]);

  // While it is open, the page says so: the feed raises its header over the
  // panel, so the panel comes from behind the bar, and hides its type tabs
  // under it. Closing says so at once, so the tabs come back straight away
  // while the panel goes.
  useEffect(() => {
    const root = document.documentElement;
    if (!open || inHeader) return;
    root.setAttribute('data-search-open', closing ? 'closing' : 'open');
    return () => root.removeAttribute('data-search-open');
  }, [open, closing]);

  useEffect(() => {
    if (!open || closing) return;

    // The page behind stays put, so the bar stays where it is. In the
    // header there is no panel over it: it scrolls as ever.
    const root = document.documentElement;
    const previous = root.style.overflow;
    if (!inHeader) root.style.overflow = 'hidden';

    // A tap anywhere that is not the bar or the panel — the header — closes.
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        bar.current?.contains(target) ||
        panel.current?.contains(target) ||
        side.current?.contains(target)
      ) {
        return;
      }
      close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);

    return () => {
      root.style.overflow = previous;
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
    // Re-run when it opens or closes, and on each search typed, so `close`
    // knows what the panel is showing.
  }, [open, closing, query]);

  const typed = query.trim();
  const active = open && !closing;

  /** The results page — for Enter, a suggested term, or "View all". */
  function goToResults(q: string) {
    // Counted for Growth, with no one's name on it.
    void publicSend('/searches', { q }).catch(() => undefined);
    dismiss();
    input.current?.blur();
    startPageLoad();
    router.push(searchHref({ q, ...filters }));
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (typed) goToResults(typed);
  }

  return (
    <>
      <form
        ref={bar}
        role="search"
        className={[
          styles.bar,
          inHeader ? styles.inHeader : styles.underHeader,
          active ? styles.barActive : '',
          open ? styles.barRaised : '',
        ]
          .filter(Boolean)
          .join(' ')}
        onSubmit={onSubmit}
        // A tap anywhere on the bar, not only on the text, starts a search.
        onClick={() => input.current?.focus()}
      >
        <SearchIcon size={18} />
        <input
          ref={input}
          type="search"
          className={styles.input}
          aria-label="Search gadgets"
          aria-expanded={active}
          aria-controls={active ? 'search-panel' : undefined}
          placeholder={PLACEHOLDER}
          enterKeyHint="search"
          autoComplete="off"
          maxLength={MAX_QUERY}
          value={query}
          onFocus={activate}
          // Escape closes the search (below), keeping what is in the bar:
          // not the browser's own clearing of the field, which would count
          // as typing and open it again.
          onKeyDown={(event) => {
            if (event.key === 'Escape') event.preventDefault();
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            activate();
          }}
        />
        {active ? (
          <button
            type="button"
            className={styles.close}
            aria-label="Close search"
            onClick={(event) => {
              // Not a tap on the bar: do not hand focus back to the field.
              event.stopPropagation();
              close({ clear: true });
            }}
          >
            <CloseIcon size={16} weight={2.2} />
          </button>
        ) : null}
        {/* In the header: what to search for, under the bar. */}
        {inHeader && active ? <HeaderTerms typed={typed} onPick={goToResults} /> : null}
      </form>

      {open && !inHeader
        ? createPortal(
            <SearchPanel
              ref={panel}
              sideRef={side}
              top={top}
              inset={inset}
              barTop={barTop}
              typed={closing ? leaving.current : typed}
              closing={closing}
              onClosed={dismiss}
              filters={filters}
              onFilters={(change) =>
                setFilters((current) => ({ ...current, ...change }))
              }
              onResults={goToResults}
              onPick={dismiss}
            />,
            document.body,
          )
        : null}
    </>
  );
}

/**
 * The header's suggestions, under the bar, over the page, from the first
 * letter typed: first a search for just what is typed (as Enter), so there
 * is always something to see, then the search terms that match, once the
 * server has them. Nothing until something is typed.
 */
function HeaderTerms({ typed, onPick }: { typed: string; onPick: (term: string) => void }) {
  // Asked of the server once typing pauses (150ms), as the panel does.
  const [asked, setAsked] = useState(typed);
  useEffect(() => {
    const timer = setTimeout(() => setAsked(typed), 150);
    return () => clearTimeout(timer);
  }, [typed]);
  const found = useQuery({
    queryKey: ['search', 'terms', asked],
    // The terms come with the listings; one listing is the least to ask.
    queryFn: () => publicGet<SearchPage>(`/search?${new URLSearchParams({ limit: '1', q: asked })}`),
    enabled: asked !== '',
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
  if (!typed) return null;
  // Still looking: from the moment something is typed until the server
  // has answered for it.
  const looking = typed !== asked || found.isFetching;
  // What is typed is the first row: not again among the terms.
  const terms = (found.data?.terms ?? []).filter(
    (term) => term.toLowerCase() !== typed.toLowerCase(),
  );
  // The server has answered for what is typed, and nothing matches: say so
  // there, not a search that would find nothing (Hillary, 2026-12-22).
  // Enter still opens the results page.
  const none = !looking && found.data?.total === 0 && terms.length === 0;

  return (
    <ul
      className={[styles.terms, styles.headerTerms].join(' ')}
      aria-label="Suggested searches"
      aria-busy={looking}
    >
      {/* A line running along the top while it looks (Hillary, 2026-12-07). */}
      {looking ? <li className={styles.looking} aria-hidden /> : null}
      <li>
        {none ? (
          <p className={[styles.term, styles.noTerm].join(' ')} role="status">
            <SearchIcon size={16} />
            <span>
              No results for <QuotedQuery q={typed} bold />
            </span>
          </p>
        ) : (
          <button
            type="button"
            className={styles.term}
            onClick={(event) => {
              event.stopPropagation();
              onPick(typed);
            }}
          >
            <SearchIcon size={16} />
            <span>
              Search for <QuotedQuery q={typed} bold />
            </span>
          </button>
        )}
      </li>
      {terms.map((term) => (
        <li key={term}>
          <button
            type="button"
            className={styles.term}
            onClick={(event) => {
              // Not a tap on the bar: do not hand focus back to the field.
              event.stopPropagation();
              onPick(term);
            }}
          >
            <SearchIcon size={16} />
            <span>{term}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function SearchPanel({
  ref,
  sideRef,
  top,
  inset,
  barTop,
  typed,
  closing,
  onClosed,
  filters,
  onFilters,
  onResults,
  onPick,
}: {
  ref: React.Ref<HTMLDivElement>;
  sideRef: React.Ref<HTMLDivElement>;
  top: number;
  inset: number;
  barTop: number;
  typed: string;
  /** Sliding back up into the bar; `onClosed` is called once it has gone. */
  closing: boolean;
  onClosed: () => void;
  filters: SearchFilterValues;
  onFilters: (change: Partial<SearchFilterValues>) => void;
  onResults: (query: string) => void;
  /** A listing was tapped: the panel goes, and the listing opens. */
  onPick: () => void;
}) {
  const { category, type, min, max } = filters;
  /** The filters start closed: the results come first. */
  const [filtersOpen, setFiltersOpen] = useState(false);

  // What was typed, asked of the server once typing pauses (150ms), not at
  // every letter.
  const [asked, setAsked] = useState(typed);
  useEffect(() => {
    const timer = setTimeout(() => setAsked(typed), 150);
    return () => clearTimeout(timer);
  }, [typed]);
  // The first few matches and the names to suggest, from the server. The
  // listing type narrows everything, suggestions included. Nothing typed
  // yet: the newest listings, so the panel is not blank. While the next
  // answer comes, the last one stays.
  const panel = useQuery({
    queryKey: ['search', 'panel', asked, type, category, min, max],
    queryFn: () => {
      const params = new URLSearchParams({ limit: String(PREVIEW) });
      if (asked) params.set('q', asked);
      if (type !== 'all') params.set('type', type);
      if (category !== 'all') params.set('category', category);
      if (min) params.set('min', min);
      if (max) params.set('max', max);
      return publicGet<SearchPage>(`/search?${params}`);
    },
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
  const terms = panel.data?.terms ?? [];
  const total = panel.data?.total ?? 0;
  const preview = useLiveListings(panel.data?.listings ?? []);

  // The suggestions float over the top of the panel. A tap anywhere else in
  // the panel puts them away until the search is typed further.
  const termList = useRef<HTMLUListElement>(null);
  const [dismissedFor, setDismissedFor] = useState<string | null>(null);
  const showTerms =
    typed !== '' && terms.length > 0 && dismissedFor !== typed && !closing;

  return (
    <>
      {/* From 768px up: the filters down the left, level with the bar. */}
      <FilterSide
        ref={sideRef}
        className={[styles.side, closing ? styles.panelClosing : ''].filter(Boolean).join(' ')}
        style={{ top: barTop }}
        values={filters}
        onChange={onFilters}
        onSubmit={() => {
          if (typed) onResults(typed);
        }}
      />
      <div
        ref={ref}
        id="search-panel"
        role="dialog"
        aria-label="Search"
        className={[styles.panel, closing ? styles.panelClosing : '']
          .filter(Boolean)
          .join(' ')}
        style={{ top, paddingTop: inset }}
        onAnimationEnd={(event) => {
          if (closing && event.target === event.currentTarget) onClosed();
        }}
        onPointerDown={(event) => {
          if (showTerms && !termList.current?.contains(event.target as Node)) {
            setDismissedFor(typed);
          }
        }}
      >
        <div className={styles.column}>
          {showTerms ? (
            <ul
              ref={termList}
              className={styles.terms}
              aria-label="Suggested searches"
            >
              {terms.map((term) => (
                <li key={term}>
                  <button
                    type="button"
                    className={styles.term}
                    onClick={() => onResults(term)}
                  >
                    <SearchIcon size={16} />
                    <span>{term}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          <div className={styles.body}>
            <section className={styles.results}>
              {/* Says what the list is — the results for exactly what was
                  typed, and how many — with the filters behind a button. */}
              <SearchFilters
                heading={
                  typed ? (
                    <>
                      Search results for <QuotedQuery q={typed} bold />
                    </>
                  ) : (
                    'Latest listings'
                  )
                }
                count={typed ? total : undefined}
                open={filtersOpen}
                onToggle={() => setFiltersOpen((current) => !current)}
                values={filters}
                onChange={onFilters}
                // Enter in the max price is Enter in the search bar.
                onSubmit={() => {
                  if (typed) onResults(typed);
                }}
              />

              {!panel.data ? null : preview.length > 0 ? (
                // A tap on a listing opens it; the search closes behind it.
                <div className={styles.rows} onClick={onPick}>
                  {preview.map((listing) => (
                    <CompactListingRow key={listing.id} listing={listing} />
                  ))}
                </div>
              ) : (
                <p className={styles.none}>
                  {typed ? (
                    <>
                      No results for <QuotedQuery q={typed} bold />
                    </>
                  ) : (
                    'Nothing matches'
                  )}
                  {category === 'all'
                    ? ''
                    : ` in ${CATEGORY_LABELS[category as Category]}`}
                  . Try a shorter search or change the filters.
                </p>
              )}

              {typed && total > 0 ? (
                <button
                  type="button"
                  className={styles.more}
                  onClick={() => onResults(typed)}
                >
                  {total > PREVIEW
                    ? `View all ${total} search results`
                    : 'View more search results'}
                </button>
              ) : null}
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
