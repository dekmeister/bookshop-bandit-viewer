/**
 * Loads `instances.json` (one JSON object per line: {"slug", "url"}) and each
 * collection's `catalogue.json`, then merges them. A collection that fails to
 * fetch or parse, has an unsupported schema major, or duplicates another's
 * instance id counts as "not loaded": the main UI then warns that a "not in the
 * collection" answer may be incomplete.
 */
import { buildCatalogue, type Catalogue } from './catalogue';
import type { Artefact } from './types';

export type SourceState = 'loaded' | 'failed' | 'skipped' | 'rejected';

export interface SourceStatus {
  /** 1-based position in instances.json: shown as "Collection 1". */
  n: number;
  slug: string;
  url: string;
  state: SourceState;
  builtAt: string | null;
  stale: boolean;
  /** For the debug view only. */
  reason: string | null;
  works: number | null;
}

export interface LoadResult {
  catalogue: Catalogue;
  sources: SourceStatus[];
  /** instances.json itself could not be read. */
  listError: string | null;
  loadedAt: string;
}

export interface InstanceLine {
  slug: string;
  url: string;
}

const TIMEOUT_MS = 20_000;

export function parseInstances(text: string): InstanceLine[] {
  const trimmed = text.trim();
  let items: unknown[];
  if (trimmed.startsWith('[')) {
    items = JSON.parse(trimmed);
  } else {
    items = trimmed
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#') && !l.startsWith('//'))
      .map((l) => JSON.parse(l));
  }
  return items.map((it, i) => {
    if (typeof it === 'string') return { slug: `collection-${i + 1}`, url: it };
    const o = it as Partial<InstanceLine>;
    if (!o || typeof o.url !== 'string') throw new Error(`instances.json line ${i + 1}: no url`);
    return { slug: String(o.slug ?? `collection-${i + 1}`), url: o.url };
  });
}

/** Minimal structural check; anything else in the file is ignored. */
export function looksLikeArtefact(x: unknown): x is Artefact {
  const a = x as Artefact;
  return (
    !!a &&
    typeof a === 'object' &&
    typeof a.schema_version === 'string' &&
    !!a.instance &&
    typeof a.instance.id === 'string' &&
    typeof a.instance.slug === 'string' &&
    typeof a.instance.built_at === 'string' &&
    !Number.isNaN(Date.parse(a.instance.built_at)) &&
    Array.isArray(a.works) &&
    a.works.every((w) => w && typeof w.id === 'string' && Array.isArray(w.authors) && Array.isArray(w.editions))
  );
}

async function fetchJson(url: string, fetchImpl: typeof fetch): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, { cache: 'no-cache', signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function loadAll(opts: {
  base?: string;
  fetchImpl?: typeof fetch;
  now?: string | Date;
} = {}): Promise<LoadResult> {
  const fetchImpl = opts.fetchImpl ?? fetch.bind(globalThis);
  const listUrl = new URL('instances.json', opts.base ?? document.baseURI).href;
  const loadedAt = new Date().toISOString();

  let lines: InstanceLine[];
  try {
    const res = await fetchImpl(listUrl, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    lines = parseInstances(await res.text());
  } catch (e) {
    return { catalogue: buildCatalogue([], opts.now), sources: [], listError: String(e), loadedAt };
  }

  const fetched = await Promise.all(
    lines.map(async (line) => {
      const url = new URL(line.url, listUrl).href;
      try {
        const data = await fetchJson(url, fetchImpl);
        if (!looksLikeArtefact(data)) throw new Error('not a catalogue file');
        return { line, url, art: data, error: null as string | null };
      } catch (e) {
        return { line, url, art: null, error: e instanceof Error ? e.message : String(e) };
      }
    }),
  );

  const arts = fetched.map((f) => f.art).filter((a): a is Artefact => !!a);
  const catalogue = buildCatalogue(arts, opts.now);
  const { report } = catalogue.merge;

  const sources: SourceStatus[] = fetched.map((f, i) => {
    const base = { n: i + 1, slug: f.line.slug, url: f.url, builtAt: null, stale: false, works: null };
    if (!f.art) return { ...base, state: 'failed', reason: f.error };
    const inst = f.art.instance;
    const skipped = report.skipped.find((s) => s.slug === inst.slug && s.schema_version === f.art!.schema_version);
    const rejected = report.rejected.find((r) => r.slug === inst.slug && r.id === inst.id);
    const builtAt = inst.built_at;
    if (skipped) return { ...base, builtAt, state: 'skipped', reason: `schema ${skipped.schema_version}: ${skipped.reason}` };
    if (rejected) return { ...base, builtAt, state: 'rejected', reason: rejected.reason };
    return {
      ...base,
      builtAt,
      state: 'loaded',
      stale: report.stale.some((s) => s.slug === inst.slug),
      reason: null,
      works: f.art.works.length,
    };
  });

  return { catalogue, sources, listError: null, loadedAt };
}

export function loadedCount(sources: SourceStatus[]): number {
  return sources.filter((s) => s.state === 'loaded').length;
}

/** True when any collection failed: "not found" answers may be incomplete. */
export function isPartial(r: LoadResult): boolean {
  return !!r.listError || r.sources.some((s) => s.state !== 'loaded');
}
