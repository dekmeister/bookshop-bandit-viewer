/**
 * The viewer's read model: merged works turned into what the screens need
 * (stable ids, display strings, search text, author and series indexes).
 */
import { mergeDetailed } from './merge';
import { buildSeries, seriesKeyOf, type SeriesView } from './series';
import { fold, hash32, isbn10to13, titleSortKey, tokens } from './text';
import type { Artefact, MergedWork, MergeResult } from './types';

export interface AuthorRef {
  key: string;
  name: string;
  sortName: string;
  role: string;
}

export interface EditionView {
  id: string;
  isbn13: string | null;
  year: number | null;
  format: string | null;
  publisher: string | null;
  pages: number | null;
  coverUrl: string | null;
}

export interface Work {
  /** Stable id: the smallest source record id. Any source id resolves too. */
  id: string;
  sourceIds: string[];
  title: string;
  subtitle: string | null;
  year: number | null;
  authors: AuthorRef[];
  /** "Ursula K. Le Guin" or "Neil Gaiman and Terry Pratchett" */
  authorLine: string;
  series: { key: string; name: string; index: string | null; num: number | null } | null;
  olWorkKey: string | null;
  editions: EditionView[];
  formats: string[];
  genres: string[];
  coverUrl: string | null;
  isbn13s: string[];
  tint: number;
  titleKey: string;
  authorKey: string;
  match: MergedWork['match'];
  /** Folded search fields. */
  search: { title: string[]; author: string[]; series: string[]; compact: string };
}

export interface Author {
  key: string;
  name: string;
  sortName: string;
  workIds: string[];
}

export interface Catalogue {
  works: Work[];
  byId: Map<string, Work>;
  byIsbn: Map<string, Work>;
  authors: Map<string, Author>;
  series: Map<string, SeriesView>;
  merge: MergeResult;
  formats: string[];
  genres: string[];
}

export const TINTS = ['#3E5C76', '#6A4C93', '#2E7D6B', '#7A4E2D', '#5B5F97', '#2F6F8F'];

/** Display name for a published format: "Hardcover" reads as "Hardback". */
export function formatLabel(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const f = raw.toLowerCase();
  if (/hard ?(cover|back)|hb\b|cloth/.test(f)) return 'Hardback';
  if (/paper ?back|mass market|trade|softcover|pb\b/.test(f)) return 'Paperback';
  if (/e-?book|kindle|epub|digital/.test(f)) return 'Ebook';
  if (/audio/.test(f)) return 'Audiobook';
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function authorKeyOf(p: { ol_author_key: string | null; wikidata_qid: string | null; match_key: string | null; name: string | null }): string {
  return p.ol_author_key || p.wikidata_qid || p.match_key || fold(p.name ?? '') || 'unknown';
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

function toWork(m: MergedWork): Work {
  const id = m.source_ids[0];
  const people = m.authors.map((p) => ({
    key: authorKeyOf(p),
    name: p.name ?? 'Unknown',
    sortName: p.sort_name ?? p.name ?? '',
    role: p.role ?? 'author',
  }));
  const writers = people.filter((p) => p.role === 'author');
  const shown = writers.length ? writers : people;
  const editions: EditionView[] = m.editions.map((e) => ({
    id: e.id,
    isbn13: e.isbn13 ?? (e.isbn10 ? isbn10to13(e.isbn10) : null),
    year: e.year ?? null,
    format: formatLabel(e.format),
    publisher: e.publishers.find((p) => p.role === 'publisher')?.name ?? e.publishers[0]?.name ?? null,
    pages: e.pages ?? null,
    coverUrl: e.cover_url ?? null,
  }));
  const years = editions.map((e) => e.year).filter((y): y is number => y != null);
  const year = m.first_published_year ?? (years.length ? Math.min(...years) : null);
  const title = m.title ?? 'Untitled';
  const series = m.series
    ? (() => {
        const index = m.series_index ?? null;
        const num = index != null && /^\d+(\.\d+)?$/.test(index.trim()) ? Number(index) : null;
        return { key: seriesKeyOf(m.series), name: m.series.name ?? 'Series', index, num };
      })()
    : null;
  const isbn13s = [...new Set(editions.map((e) => e.isbn13).filter((x): x is string => !!x))];
  const authorTokens = people.flatMap((p) => tokens(p.name));
  const titleTokens = tokens([title, m.subtitle ?? ''].join(' '));
  return {
    id,
    sourceIds: m.source_ids,
    title,
    subtitle: m.subtitle ?? null,
    year,
    authors: shown,
    authorLine: joinNames(shown.map((p) => p.name)),
    series,
    olWorkKey: m.ol_work_key ?? null,
    editions,
    formats: [...new Set(editions.map((e) => e.format).filter((f): f is string => !!f))],
    genres: m.tags?.genre ?? [],
    // newest edition with a cover
    coverUrl: [...editions].reverse().find((e) => e.coverUrl)?.coverUrl ?? null,
    isbn13s,
    tint: hash32(id) % TINTS.length,
    titleKey: titleSortKey(title),
    authorKey: fold(shown[0]?.sortName ?? ''),
    match: m.match,
    search: {
      title: titleTokens,
      author: authorTokens,
      series: series ? tokens(series.name) : [],
      compact: [...titleTokens, ...authorTokens].join(''),
    },
  };
}

export function buildCatalogue(artefacts: Artefact[], now?: string | Date): Catalogue {
  const { result, accepted } = mergeDetailed(artefacts, { now, extras: true });
  const works = result.works.map(toWork);
  const byId = new Map<string, Work>();
  const byIsbn = new Map<string, Work>();
  const authors = new Map<string, Author>();
  for (const w of works) {
    for (const sid of w.sourceIds) byId.set(sid, w);
    for (const isbn of w.isbn13s) if (!byIsbn.has(isbn)) byIsbn.set(isbn, w);
    for (const a of w.authors) {
      const entry = authors.get(a.key) ?? { key: a.key, name: a.name, sortName: a.sortName, workIds: [] };
      entry.workIds.push(w.id);
      authors.set(a.key, entry);
    }
  }
  const collator = new Intl.Collator('en');
  return {
    works,
    byId,
    byIsbn,
    authors,
    series: buildSeries(works, accepted),
    merge: result,
    formats: [...new Set(works.flatMap((w) => w.formats))].sort(collator.compare),
    genres: [...new Set(works.flatMap((w) => w.genres))].sort(collator.compare),
  };
}
