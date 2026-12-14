/**
 * Search behind the answer banner (VW-01, VW-02).
 *
 *  - Results update on every keystroke from the first character.
 *  - A complete ISBN is an exact lookup: owned or missing, never fuzzy.
 *  - Otherwise every query word must start a word of the title, an author or
 *    the series (so "le gui" finds Le Guin); "leguin" also matches.
 *  - With no such match, typo-tolerant matching runs; its results still count
 *    as owned, but the banner says "Closest match".
 *  - "Not found" needs three or more characters, to avoid a red flash while
 *    typing. A shorter query with no match says there are no results yet, so
 *    the screen is never blank.
 */
import type { Catalogue, Work } from './catalogue';
import { asIsbn13, editDistance, fold, tokens } from './text';

export type Answer =
  | { kind: 'empty' }
  | { kind: 'short'; query: string }
  | { kind: 'owned'; query: string; mode: 'exact' | 'fuzzy' | 'isbn'; results: Work[] }
  | { kind: 'missing'; query: string; isbn: string | null };

export const MIN_NOT_FOUND = 3;

const startsAny = (t: string, hay: string[]) => hay.some((h) => h.startsWith(t));

function exactScore(w: Work, qt: string[], compactQ: string): number | null {
  const s = w.search;
  const all = [...s.title, ...s.author, ...s.series];
  const isbnHit = (t: string) => /^\d+$/.test(t) && w.isbn13s.some((i) => i.startsWith(t));
  const every = qt.every((t) => startsAny(t, all) || isbnHit(t));
  const compact = compactQ.length >= 4 && qt.length === 1 && s.compact.includes(compactQ);
  if (!every && !compact) return null;
  // lower is better: title start, all in title, all in author, series, other
  const titleJoined = s.title.join(' ');
  if (titleJoined.startsWith(qt.join(' '))) return 0;
  if (qt.every((t) => startsAny(t, s.title))) return 1;
  if (qt.every((t) => startsAny(t, s.author))) return 2;
  if (qt.every((t) => startsAny(t, s.series))) return 3;
  return 4;
}

function fuzzyScore(w: Work, qt: string[]): number | null {
  const s = w.search;
  const all = [...s.title, ...s.author, ...s.series];
  let total = 0;
  for (const t of qt) {
    if (t.length < 4 || /^\d+$/.test(t)) {
      if (!startsAny(t, all)) return null;
      continue;
    }
    const max = t.length >= 7 ? 2 : 1;
    let best = max + 1;
    for (const h of all) {
      best = Math.min(best, editDistance(t, h, max));
      if (h.length > t.length) best = Math.min(best, editDistance(t, h.slice(0, t.length), max));
      if (best === 0) break;
    }
    if (best > max) return null;
    total += best;
  }
  return total;
}

function ranked(list: [Work, number][]): Work[] {
  return list
    .sort((a, b) => a[1] - b[1] || a[0].titleKey.localeCompare(b[0].titleKey) || (a[0].year ?? 0) - (b[0].year ?? 0))
    .map(([w]) => w);
}

export function search(cat: Catalogue, raw: string): Answer {
  const query = raw.trim();
  if (!query) return { kind: 'empty' };

  const isbn = asIsbn13(query);
  if (isbn) {
    const w = cat.byIsbn.get(isbn);
    return w
      ? { kind: 'owned', query, mode: 'isbn', results: [w] }
      : { kind: 'missing', query, isbn };
  }

  const qt = tokens(query);
  const folded = fold(query);
  if (!qt.length) return { kind: 'short', query };
  const compactQ = qt.join('');

  const exact: [Work, number][] = [];
  for (const w of cat.works) {
    const sc = exactScore(w, qt, compactQ);
    if (sc !== null) exact.push([w, sc]);
  }
  if (exact.length) return { kind: 'owned', query, mode: 'exact', results: ranked(exact) };

  if (folded.length >= MIN_NOT_FOUND) {
    const fuzzy: [Work, number][] = [];
    for (const w of cat.works) {
      const sc = fuzzyScore(w, qt);
      if (sc !== null) fuzzy.push([w, sc]);
    }
    if (fuzzy.length) return { kind: 'owned', query, mode: 'fuzzy', results: ranked(fuzzy).slice(0, 20) };
    return { kind: 'missing', query, isbn: null };
  }
  return { kind: 'short', query };
}

/** Text for an answer: the heading and the sub-line. */
export function answerText(a: Answer): { heading: string; sub: string } | null {
  if (a.kind === 'owned') {
    const n = a.results.length;
    const sub =
      a.mode === 'isbn'
        ? 'Matched by ISBN'
        : a.mode === 'fuzzy'
          ? `Closest match for “${a.query}”`
          : n === 1
            ? `1 book matches “${a.query}”`
            : `${n} books match “${a.query}”`;
    return { heading: 'Already on the shelf', sub };
  }
  if (a.kind === 'missing') {
    return {
      heading: 'Not in the collection yet',
      sub: a.isbn ? `No book with ISBN ${a.isbn}` : `Nothing matches “${a.query}”`,
    };
  }
  if (a.kind === 'short') {
    return { heading: 'No search results yet', sub: `Keep typing to check the shelf for “${a.query}”` };
  }
  return null;
}
