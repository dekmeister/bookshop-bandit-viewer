/**
 * Merge of published artefacts from any number of collections.
 *
 * A line-for-line port of the reference merger, bookshop_bandit_core.merge (SC-05),
 * so the viewer and the management app agree on identity. The parity test in
 * tests/merge.test.ts runs it over bookshop-bandit's fixtures/merge and compares with
 * expected-merge.json. Keep the two in step: change the Python first.
 *
 * Rules: works merge by ol_work_key, then any shared ISBN-13, then a manual
 * match key, then title + first-author key (marked fuzzy, only between
 * artefacts with the same normaliser major, never within one instance, never
 * across differing ol_work_keys). Authors by ol_author_key or wikidata_qid, then
 * normalised name. Publishers by wikidata_qid, then normalised name. Field
 * conflicts: the most recently built artefact wins; every conflict is reported.
 *
 * `extras: true` adds what the viewer needs beyond the reference output
 * (merged work tags, and the list of accepted artefacts).
 */
import type {
  Artefact,
  MatchKind,
  MergedEdition,
  MergedPerson,
  MergedPublisher,
  MergedWork,
  MergeReport,
  MergeResult,
  RawPerson,
  RawPublisher,
  RawWork,
  Tags,
} from './types';

export const SUPPORTED_MAJORS = new Set([1]);
export const STALE_DAYS = 30;
const DAY_MS = 86_400_000;
const FIELDS = [
  'title',
  'subtitle',
  'first_published_year',
  'language',
  'ol_work_key',
  'wikidata_qid',
  'series_index',
] as const;

export function major(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const head = String(v).split('.')[0].trim();
  return /^[+-]?\d+$/.test(head) ? parseInt(head, 10) : null;
}

class UnionFind {
  parent = new Map<number, number>();
  members = new Map<number, number[]>();

  find(x: number): number {
    if (!this.parent.has(x)) {
      this.parent.set(x, x);
      this.members.set(x, [x]);
    }
    while (this.parent.get(x) !== x) {
      const p = this.parent.get(x)!;
      this.parent.set(x, this.parent.get(p)!);
      x = this.parent.get(x)!;
    }
    return x;
  }

  union(a: number, b: number): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra === rb) return;
    const keep = Math.min(ra, rb);
    const drop = Math.max(ra, rb);
    this.parent.set(drop, keep);
    this.members.set(keep, [...this.members.get(keep)!, ...this.members.get(drop)!]);
    this.members.delete(drop);
  }
}

type Node = [number, RawWork]; // (index into accepted, work)

const cmp = (a: string | number, b: string | number) => (a < b ? -1 : a > b ? 1 : 0);
const empty = (v: unknown) => v === null || v === undefined || v === '';

export interface MergeOptions {
  now?: string | Date;
  extras?: boolean;
}

export function merge(artefacts: Artefact[], opts: MergeOptions = {}): MergeResult {
  return mergeDetailed(artefacts, opts).result;
}

export function mergeDetailed(
  artefacts: Artefact[],
  opts: MergeOptions = {},
): { result: MergeResult; accepted: Artefact[] } {
  const report: MergeReport = { rejected: [], skipped: [], stale: [], conflicts: [] };
  const accepted: Artefact[] = [];
  const seenIds = new Map<string, string>();
  const current = opts.now ? new Date(opts.now).getTime() : Date.now();

  for (const art of artefacts) {
    const inst = (art.instance ?? {}) as Partial<Artefact['instance']>;
    const m = major(art.schema_version);
    if (m === null || !SUPPORTED_MAJORS.has(m)) {
      report.skipped.push({
        slug: inst.slug,
        schema_version: art.schema_version,
        reason: 'unsupported schema major version',
      });
      continue;
    }
    if (inst.id !== undefined && seenIds.has(inst.id)) {
      report.rejected.push({
        slug: inst.slug,
        id: inst.id,
        reason:
          `instance id already used by '${seenIds.get(inst.id)}'` +
          ' (copied database? use `bookshop-bandit instance fork`)',
      });
      continue;
    }
    seenIds.set(inst.id!, inst.slug!);
    if (current - new Date(inst.built_at!).getTime() > STALE_DAYS * DAY_MS) {
      report.stale.push({ slug: inst.slug!, built_at: inst.built_at! });
    }
    accepted.push(art);
  }

  // newest first, so "most recently built wins" is "first value seen wins"
  accepted.sort(
    (a, b) =>
      cmp(b.instance.built_at, a.instance.built_at) || cmp(b.instance.id, a.instance.id),
  );
  const nodes: Node[] = [];
  accepted.forEach((art, ai) => {
    for (const w of art.works ?? []) nodes.push([ai, w]);
  });
  const uf = new UnionFind();
  for (let i = 0; i < nodes.length; i++) uf.find(i);

  const indexBy = (keyfn: (w: RawWork) => (string | null | undefined)[]) => {
    const idx = new Map<string, number[]>();
    nodes.forEach(([, w], i) => {
      for (const k of keyfn(w)) {
        if (!k) continue;
        if (!idx.has(k)) idx.set(k, []);
        idx.get(k)!.push(i);
      }
    });
    return idx;
  };

  const matchKind = new Map<number, MatchKind>();
  const exactKinds: [MatchKind, (w: RawWork) => (string | null | undefined)[]][] = [
    ['ol_work_key', (w) => [w.ol_work_key]],
    ['isbn13', (w) => w.match_keys?.isbn13 ?? []],
    ['manual', (w) => [w.match_keys?.manual]],
  ];
  for (const [kind, fn] of exactKinds) {
    for (const members of indexBy(fn).values()) {
      for (const m of members.slice(1)) {
        const aOl = nodes[members[0]][1].ol_work_key;
        const bOl = nodes[m][1].ol_work_key;
        if (kind === 'isbn13' && aOl && bOl && aOl !== bOl) {
          report.conflicts.push({
            type: 'isbn_vs_ol_work_key',
            ol_work_keys: [...new Set([aOl, bOl])].sort(),
            resolution: 'ISBN wins',
          });
        }
        uf.union(members[0], m);
        const root = uf.find(m);
        if (!matchKind.has(root)) matchKind.set(root, kind);
      }
    }
  }

  // fuzzy: title + first author, same normaliser major, different instances, compatible OL keys
  const byFuzzy = new Map<string, number[]>();
  nodes.forEach(([ai, w], i) => {
    const key = w.match_keys?.title_author;
    if (!key) return;
    const fk = `${major(accepted[ai].instance.normaliser_version)}\u0000${key}`;
    if (!byFuzzy.has(fk)) byFuzzy.set(fk, []);
    byFuzzy.get(fk)!.push(i);
  });
  for (const members of byFuzzy.values()) {
    for (const m of members.slice(1)) {
      const r0 = uf.find(members[0]);
      const rm = uf.find(m);
      if (r0 === rm) continue;
      const group = [...uf.members.get(r0)!, ...uf.members.get(rm)!];
      const insts = group.map((j) => nodes[j][0]);
      const ols = new Set(group.map((j) => nodes[j][1].ol_work_key).filter((k) => k != null));
      const sameInstance = insts.length !== new Set(insts).size;
      if (ols.size > 1 || sameInstance) continue;
      uf.union(members[0], m);
      matchKind.set(uf.find(m), 'fuzzy');
    }
  }

  const works = [...uf.members.entries()].map(([root, members]) =>
    mergeGroup(accepted, nodes, [...members], matchKind.get(root) ?? 'single', report, !!opts.extras),
  );
  works.sort((a, b) => cmp(a.title ?? '', b.title ?? '') || cmp(a.source_ids[0], b.source_ids[0]));

  const result: MergeResult = {
    sources: [...accepted]
      .sort((a, b) => cmp(a.instance.slug, b.instance.slug))
      .map((a) => ({ id: a.instance.id, slug: a.instance.slug, built_at: a.instance.built_at })),
    works,
    report,
  };
  return { result, accepted };
}

function mergeGroup(
  accepted: Artefact[],
  nodes: Node[],
  members: number[],
  kind: MatchKind,
  report: MergeReport,
  extras: boolean,
): MergedWork {
  members.sort((a, b) => a - b); // newest artefact first (see sort above)
  const slugOf = (i: number) => accepted[nodes[i][0]].instance.slug;
  const out: Partial<MergedWork> & Record<string, unknown> = {
    match: members.length > 1 ? kind : 'single',
  };
  for (const f of FIELDS) {
    const present = members
      .map((i) => [slugOf(i), nodes[i][1][f]] as const)
      .filter(([, v]) => !empty(v));
    if (!present.length) continue;
    (out as Record<string, unknown>)[f] = present[0][1];
    if (new Set(present.map(([, v]) => JSON.stringify(v))).size > 1) {
      report.conflicts.push({
        type: 'field',
        field: f,
        title: out.title,
        values: Object.fromEntries(present),
        winner: present[0][0],
      });
    }
  }
  out.series = members.map((i) => nodes[i][1].series).find((s) => s && Object.keys(s).length) ?? null;
  out.authors = mergePeople(nodes, members);

  const editions = new Map<string, MergedEdition>();
  const holdings: Record<string, number> = {};
  for (const i of members) {
    const slug = slugOf(i);
    for (const e of nodes[i][1].editions ?? []) {
      const key = e.isbn13 || `id:${e.id}`;
      const cc = e.copy_count || 0;
      holdings[slug] = (holdings[slug] ?? 0) + cc;
      const existing = editions.get(key);
      if (existing) {
        existing.holdings[slug] = (existing.holdings[slug] ?? 0) + cc;
        continue;
      }
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { copy_count: _cc, sites: _s, ...rest } = e;
      editions.set(key, { ...rest, publishers: mergePublishers(e.publishers ?? []), holdings: { [slug]: cc } });
    }
  }
  out.editions = [...editions.values()].sort(
    (a, b) =>
      cmp(a.year || 0, b.year || 0) || cmp(a.isbn13 || '', b.isbn13 || '') || cmp(a.id, b.id),
  );
  out.holdings = Object.fromEntries(Object.entries(holdings).sort(([a], [b]) => cmp(a, b)));
  out.sources = [...new Set(members.map(slugOf))].sort();
  out.source_ids = members.map((i) => nodes[i][1].id).sort();
  if (extras) out.tags = mergeTags(members.map((i) => nodes[i][1].tags));
  return out as MergedWork;
}

function mergeTags(all: (Tags | undefined)[]): Tags {
  const out: Tags = {};
  for (const tags of all) {
    for (const [group, values] of Object.entries(tags ?? {})) {
      const list = (out[group] ??= []);
      for (const v of values) if (!list.includes(v)) list.push(v);
    }
  }
  return out;
}

const PERSON_KEYS = ['name', 'sort_name', 'ol_author_key', 'wikidata_qid', 'role', 'position', 'match_key'] as const;

function mergePeople(nodes: Node[], members: number[]): MergedPerson[] {
  const people: MergedPerson[] = [];
  for (const i of members) {
    for (const a of nodes[i][1].authors ?? []) {
      const match = people.find(
        (p) =>
          (a.ol_author_key && a.ol_author_key === p.ol_author_key) ||
          (a.wikidata_qid && a.wikidata_qid === p.wikidata_qid) ||
          (a.match_key && a.match_key === p.match_key),
      );
      if (match) {
        match.ol_author_key = match.ol_author_key || a.ol_author_key || null;
        match.wikidata_qid = match.wikidata_qid || a.wikidata_qid || null;
        continue;
      }
      people.push(
        Object.fromEntries(PERSON_KEYS.map((k) => [k, (a as RawPerson)[k] ?? null])) as unknown as MergedPerson,
      );
    }
  }
  return people.sort(
    (a, b) => cmp(a.position || 0, b.position || 0) || cmp(a.sort_name || '', b.sort_name || ''),
  );
}

function mergePublishers(pubs: RawPublisher[]): MergedPublisher[] {
  const out: MergedPublisher[] = [];
  for (const p of pubs) {
    if (
      out.some(
        (q) =>
          (p.wikidata_qid && p.wikidata_qid === q.wikidata_qid) ||
          (p.match_key && p.match_key === q.match_key),
      )
    ) {
      continue;
    }
    out.push({
      name: p.name ?? null,
      wikidata_qid: p.wikidata_qid ?? null,
      role: p.role ?? null,
      match_key: p.match_key ?? null,
    });
  }
  return out;
}
