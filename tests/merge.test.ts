import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { merge, mergeDetailed } from '../src/data/merge';
import type { Artefact } from '../src/data/types';

// Copied from bookshop-bandit/fixtures/merge (regenerate there with
// `uv run python scripts/make_merge_fixture.py`, then copy again).
const dir = new URL('./fixtures/merge/', import.meta.url);
const load = (name: string) => JSON.parse(readFileSync(new URL(name, dir), 'utf8'));
const artefacts = (): Artefact[] => ['attic', 'office', 'storage'].map((s) => load(`${s}.json`));
const NOW = '2026-12-12T00:00:00Z';

describe('merge (parity with bookshop_bandit_core.merge)', () => {
  it('reproduces expected-merge.json exactly', () => {
    expect(merge(artefacts(), { now: NOW })).toEqual(load('expected-merge.json'));
  });

  it('is independent of input order', () => {
    const a = merge(artefacts(), { now: NOW });
    const b = merge(artefacts().reverse(), { now: NOW });
    expect(b.works).toEqual(a.works);
  });

  it('rejects a second artefact with the same instance id', () => {
    const [bh] = artefacts();
    const copy = structuredClone(bh);
    copy.instance.slug = 'copy';
    const r = merge([bh, copy], { now: NOW });
    expect(r.report.rejected).toHaveLength(1);
    expect(r.report.rejected[0].slug).toBe('copy');
    expect(r.sources.map((s) => s.slug)).toEqual(['attic']);
  });

  it('skips an unsupported schema major entirely', () => {
    const [bh, rw] = artefacts();
    rw.schema_version = '2.0.0';
    const r = merge([bh, rw], { now: NOW });
    expect(r.report.skipped).toEqual([
      { slug: 'office', schema_version: '2.0.0', reason: 'unsupported schema major version' },
    ]);
    expect(r.works.every((w) => !w.sources.includes('office'))).toBe(true);
  });

  it('extras: unions tags and returns accepted artefacts newest first', () => {
    const arts = artefacts();
    arts[0].works[0].tags = { genre: ['History'] };
    const { result, accepted } = mergeDetailed(arts, { now: NOW, extras: true });
    expect(accepted.map((a) => a.instance.slug)).toEqual(['office', 'attic', 'storage']);
    const local = result.works.find((w) => w.title === 'A Local History')!;
    expect(local.tags).toEqual({ genre: ['History'] });
  });
});
