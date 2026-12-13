/**
 * Series view: shows as much as the data allows and never claims more.
 *
 *   full        a published list of every book in the series (proposed optional
 *               top-level `series` array in the artefact)
 *   numbered    `series_index` on owned works: gaps below the highest owned
 *               number are shown as "Title not in the catalogue"
 *   unnumbered  series name only: owned books by year, nothing about gaps
 *
 * The level is picked per series. Works are already merged, so grouping them
 * by series key takes the union of owned numbers across collections; a number
 * that differs between collections was resolved by the merge (newest build
 * wins) and appears in the conflict report.
 */
import type { Work } from './catalogue';
import { fold } from './text';
import type { Artefact, PublishedSeries, RawSeriesRef } from './types';

export type SeriesLevel = 'full' | 'numbered' | 'unnumbered';

export interface SeriesRowData {
  /** Number as shown on the badge, or null when unnumbered. */
  n: string | null;
  num: number | null;
  title: string;
  year: number | null;
  owned: boolean;
  /** Missing rows are never links: there is no page for a book that isn't owned. */
  workId: string | null;
  /** Numbered level: a gap whose title we don't know. */
  unknownTitle?: boolean;
}

export interface SeriesView {
  key: string;
  name: string;
  level: SeriesLevel;
  authors: { key: string; name: string }[];
  rows: SeriesRowData[];
  ownedCount: number;
  total: number | null;
  missingNumbers: number[];
  hasBar: boolean;
  summary: string;
  note: string | null;
}

export function seriesKeyOf(ref: Pick<RawSeriesRef, 'id' | 'name'>): string {
  const k = fold(ref.name ?? '').replace(/ /g, '-');
  return k || `id-${ref.id}`;
}

const parseNum = (v: string | number | null | undefined): number | null => {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return /^\d+(\.\d+)?$/.test(s) ? Number(s) : null;
};

const fmtNum = (n: number) => String(n);

const byYearTitle = (a: Work, b: Work) =>
  (a.year ?? 9999) - (b.year ?? 9999) || a.titleKey.localeCompare(b.titleKey);

export function listNumbers(nums: number[]): string {
  const s = nums.map(fmtNum);
  if (s.length === 1) return `number ${s[0]} is missing`;
  return `numbers ${s.slice(0, -1).join(', ')} and ${s[s.length - 1]} are missing`;
}

function findPublished(name: string, key: string, accepted: Artefact[]): PublishedSeries | null {
  // accepted is newest first, so the newest published list wins
  for (const art of accepted) {
    for (const s of art.series ?? []) {
      if (!s || !Array.isArray(s.entries)) continue;
      const k = (s.match_key ? fold(s.match_key) : fold(s.name ?? '')).replace(/ /g, '-');
      if (k === key || fold(s.name ?? '') === fold(name)) return s;
    }
  }
  return null;
}

export function buildSeries(works: Work[], accepted: Artefact[]): Map<string, SeriesView> {
  const groups = new Map<string, Work[]>();
  for (const w of works) {
    if (!w.series) continue;
    const list = groups.get(w.series.key) ?? [];
    list.push(w);
    groups.set(w.series.key, list);
  }
  const out = new Map<string, SeriesView>();
  for (const [key, owned] of groups) {
    const name = owned.find((w) => w.series?.name)?.series?.name ?? 'Series';
    out.set(key, seriesView(key, name, owned, findPublished(name, key, accepted)));
  }
  return out;
}

export function seriesView(
  key: string,
  name: string,
  owned: Work[],
  published: PublishedSeries | null,
): SeriesView {
  const authors = new Map<string, string>();
  for (const w of owned) for (const a of w.authors) authors.set(a.key, a.name);
  const base = { key, name, authors: [...authors].map(([k, n]) => ({ key: k, name: n })) };
  const ownedRow = (w: Work): SeriesRowData => ({
    n: w.series?.num != null ? fmtNum(w.series.num) : null,
    num: w.series?.num ?? null,
    title: w.title,
    year: w.year,
    owned: true,
    workId: w.id,
  });

  if (published && published.entries.length) {
    const entries = published.entries
      .map((e, i) => ({ ...e, num: parseNum(e.index), i }))
      .sort((a, b) => (a.num ?? Infinity) - (b.num ?? Infinity) || a.i - b.i);
    const used = new Set<string>();
    const rows: SeriesRowData[] = entries.map((e) => {
      const w =
        owned.find((o) => !used.has(o.id) && e.num != null && o.series?.num === e.num) ??
        owned.find((o) => !used.has(o.id) && fold(o.title) === fold(e.title));
      if (w) {
        used.add(w.id);
        return { ...ownedRow(w), n: e.num != null ? fmtNum(e.num) : String(e.index), num: e.num, year: w.year ?? e.year ?? null };
      }
      return {
        n: e.num != null ? fmtNum(e.num) : String(e.index),
        num: e.num,
        title: e.title,
        year: e.year ?? null,
        owned: false,
        workId: null,
      };
    });
    // owned books the published list doesn't know about still show
    for (const w of owned.filter((o) => !used.has(o.id)).sort(byYearTitle)) rows.push(ownedRow(w));
    const ownedCount = rows.filter((r) => r.owned).length;
    return {
      ...base,
      level: 'full',
      rows,
      ownedCount,
      total: rows.length,
      missingNumbers: rows.filter((r) => !r.owned && r.num != null).map((r) => r.num!),
      hasBar: true,
      summary: `${ownedCount} of ${rows.length} on the shelf`,
      note: null,
    };
  }

  const numbered = owned.filter((w) => w.series?.num != null);
  if (numbered.length) {
    const nums = new Set(numbered.map((w) => w.series!.num!));
    const max = Math.floor(Math.max(...nums));
    const gaps: number[] = [];
    for (let n = 1; n <= max; n++) if (!nums.has(n)) gaps.push(n);
    const rows: SeriesRowData[] = [
      ...[...numbered].sort((a, b) => a.series!.num! - b.series!.num! || byYearTitle(a, b)).map(ownedRow),
      ...gaps.map((n) => ({
        n: fmtNum(n),
        num: n,
        title: 'Title not in the catalogue',
        year: null,
        owned: false,
        workId: null,
        unknownTitle: true,
      })),
    ].sort((a, b) => a.num! - b.num!);
    // owned books without a number go last, by year, with no badge
    for (const w of owned.filter((o) => o.series?.num == null).sort(byYearTitle)) rows.push(ownedRow(w));
    return {
      ...base,
      level: 'numbered',
      rows,
      ownedCount: owned.length,
      total: null,
      missingNumbers: gaps,
      hasBar: true,
      summary: gaps.length
        ? `${owned.length} on the shelf · ${listNumbers(gaps)}`
        : `${owned.length} on the shelf`,
      note: 'Only the books on the shelf are listed in the catalogue, so later books in this series may exist.',
    };
  }

  return {
    ...base,
    level: 'unnumbered',
    rows: [...owned].sort(byYearTitle).map(ownedRow),
    ownedCount: owned.length,
    total: null,
    missingNumbers: [],
    hasBar: false,
    summary: `${owned.length} on the shelf`,
    note: 'This series has no numbering in the catalogue, so missing books can’t be shown. Listed by year.',
  };
}

/** What the series card on a detail page says. */
export function seriesCard(view: SeriesView, work: Work): { heading: string; sub: string } {
  const num = work.series?.num;
  const heading = num != null ? `Book ${fmtNum(num)} of ${view.name}` : `Part of ${view.name}`;
  let sub: string;
  if (view.level === 'full') {
    const missing = view.rows.length - view.ownedCount;
    sub = missing ? `${view.summary} · see which are missing` : `All ${view.rows.length} on the shelf`;
  } else if (view.level === 'numbered') {
    sub = view.summary;
  } else {
    sub = `${view.summary} · see the series`;
  }
  return { heading, sub };
}
