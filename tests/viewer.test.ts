import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildCatalogue, formatLabel } from '../src/data/catalogue';
import { loadAll, parseInstances, isPartial, loadedCount } from '../src/data/load';
import { answerText, search } from '../src/data/search';
import { loadSite, parseSiteSettings } from '../src/data/site';
import { seriesCard } from '../src/data/series';
import { asIsbn13, editDistance, fold, isBooklandEan } from '../src/data/text';
import type { Artefact } from '../src/data/types';
import { knownLookup, lookupIsbn, parseLookup } from '../src/data/lookup';
import { findSimilar, isbnVerdict } from '../src/data/similar';
import { coverFailed, coverMode, coverPixels, coverSrc, markCoverFailed } from '../src/lib/covers';

const read = (p: string) => JSON.parse(readFileSync(new URL(`../dev-data/sample/${p}`, import.meta.url), 'utf8'));
const home: Artefact = read('instances/home/catalogue.json');
const flat: Artefact = read('instances/flat/catalogue.json');
const NOW = '2026-12-13T12:00:00Z';
const cat = buildCatalogue([home, flat], NOW);
const titles = (q: string) => {
  const a = search(cat, q);
  return a.kind === 'owned' ? a.results.map((w) => w.title) : a.kind;
};

describe('text', () => {
  it('folds accents, case and punctuation', () => {
    expect(fold('García Márquez')).toBe('garcia marquez');
    expect(fold('Ursula K. Le Guin')).toBe('ursula k le guin');
    expect(fold("O'Brien & Co")).toBe('obrien and co');
  });
  it('recognises ISBNs, with hyphens, and converts ISBN-10', () => {
    expect(asIsbn13('978-0-441-47812-5')).toBe('9780441478125');
    expect(asIsbn13('0441478123')).toBe('9780441478125');
    expect(asIsbn13('9780441478126')).toBeNull(); // bad check digit
    expect(asIsbn13('978044147')).toBeNull(); // incomplete
    expect(isBooklandEan('9780441478125')).toBe(true);
    expect(isBooklandEan('5012345678900')).toBe(false);
  });
  it('edit distance counts a transposition as one', () => {
    expect(editDistance('guin', 'giun', 1)).toBe(1);
    expect(editDistance('piranesi', 'piranisi', 2)).toBe(1);
    expect(editDistance('abc', 'xyz', 1)).toBe(2);
  });
  it('normalises formats for display', () => {
    expect(formatLabel('Hardcover')).toBe('Hardback');
    expect(formatLabel('Mass Market Paperback')).toBe('Paperback');
    expect(formatLabel(null)).toBeNull();
  });
});

describe('catalogue', () => {
  it('merges the same work across collections into one stable id', () => {
    const p = cat.works.filter((w) => w.title === 'Piranesi');
    expect(p).toHaveLength(1);
    expect(p[0].editions).toHaveLength(2);
    expect(p[0].sourceIds).toHaveLength(2);
    for (const sid of p[0].sourceIds) expect(cat.byId.get(sid)).toBe(p[0]);
    expect(p[0].id).toBe(p[0].sourceIds[0]);
  });
  it('lists formats and genres for the filters', () => {
    expect(cat.formats).toEqual(['Hardback', 'Paperback']);
    expect(cat.genres).toContain('Science fiction');
  });
  it('joins several authors', () => {
    expect(cat.works.find((w) => w.title === 'Good Omens')!.authorLine).toBe('Neil Gaiman and Terry Pratchett');
  });
});

describe('search', () => {
  it('matches word prefixes across title, author and series', () => {
    expect(titles('le guin')).toEqual(['The Dispossessed', 'The Farthest Shore', 'The Left Hand of Darkness', 'A Wizard of Earthsea']); // title order ignores a leading article
    expect(titles('le gui')).toHaveLength(4);
    expect(titles('leguin')).toHaveLength(4);
    expect(titles('murderbot')).toEqual(['All Systems Red', 'Artificial Condition', 'Exit Strategy', 'Network Effect']);
    expect(titles('marquez')).toEqual(['One Hundred Years of Solitude']);
  });
  it('ranks title matches first', () => {
    expect(titles('piranesi')).toEqual(['Piranesi']);
    expect((titles('clarke') as string[])[0]).toBe('Jonathan Strange & Mr Norrell');
  });
  it('falls back to typo-tolerant matches, marked as closest', () => {
    const a = search(cat, 'piranisi');
    expect(a.kind).toBe('owned');
    expect(a.kind === 'owned' && a.mode).toBe('fuzzy');
    expect(answerText(a)!.sub).toBe('Closest match for “piranisi”');
  });
  it('treats an ISBN as an exact lookup', () => {
    const a = search(cat, '978-1-250-22986-1');
    expect(a.kind === 'owned' && a.results[0].title).toBe('Network Effect');
    expect(answerText(a)!.sub).toBe('Matched by ISBN');
    const m = search(cat, '9780141439518');
    expect(m.kind).toBe('missing');
    // ISBN-10 of an owned edition
    expect(search(cat, '0441478123').kind).toBe('owned');
  });
  it('says not found only from three characters', () => {
    expect(search(cat, 'zq').kind).toBe('short');
    expect(answerText(search(cat, 'zq'))).toEqual({
      heading: 'No search results yet',
      sub: 'Keep typing to check the shelf for “zq”',
    });
    expect(search(cat, 'zqx').kind).toBe('missing');
    expect(answerText(search(cat, 'the lathe of heaven'))).toEqual({
      heading: 'Not in the collection yet',
      sub: 'Nothing matches “the lathe of heaven”',
    });
    expect(search(cat, '   ').kind).toBe('empty');
  });
  it('counts books in the sub-line', () => {
    expect(answerText(search(cat, 'piranesi'))!.sub).toBe('1 book matches “piranesi”');
    expect(answerText(search(cat, 'le guin'))!.sub).toBe('4 books match “le guin”');
  });
});

describe('ISBN suggestions', () => {
  const similar = (title: string, authors: string[] = [], workKey: string | null = null) => {
    const s = findSimilar(cat, { title, authors, workKey });
    const names = (list: typeof s.editions) => list.map((w) => w.title);
    return { editions: names(s.editions), likely: names(s.likely), titles: names(s.titles) };
  };

  it('knows another edition by its Open Library work, whatever the title says', () => {
    expect(similar('Piranèse', [], 'OL20893680W').editions).toEqual(['Piranesi']);
  });
  it('calls a title and author match likely, ignoring a subtitle only one side has', () => {
    expect(similar('The Dispossessed: An Ambiguous Utopia', ['Ursula K. Le Guin'], 'OL0W').likely).toEqual([
      'The Dispossessed',
    ]);
  });
  it('does not treat differing subtitles as the same book', () => {
    const w = cat.works.find((x) => x.title === 'The Dispossessed')!;
    const one = { ...cat, works: [{ ...w, subtitle: 'Volume One' }] };
    const s = findSimilar(one, { title: 'The Dispossessed: Volume Two', authors: ['Le Guin'], workKey: null });
    expect([s.likely.length, s.titles.length]).toEqual([0, 1]);
  });
  it('offers resembling titles without calling them editions', () => {
    expect(similar('The Dispossessed', ['Someone Else'])).toEqual({
      editions: [],
      likely: [],
      titles: ['The Dispossessed'],
    });
    expect(similar('A Wizard of the Earthsea Isles', ['Ursula K. Le Guin']).titles[0]).toBe('A Wizard of Earthsea');
  });
  it('suggests nothing for an unrelated book, even by an owned author', () => {
    expect(similar('The Lathe of Heaven', ['Ursula K. Le Guin'])).toEqual({ editions: [], likely: [], titles: [] });
  });

  it('words the banner by what the lookup found', () => {
    const found = (title: string, authors: string[], workKey: string | null = null) =>
      isbnVerdict(cat, '9780143111597', { kind: 'found', book: { title, authors, workKey } });
    expect(found('Piranesi', [], 'OL20893680W')).toMatchObject({ tone: 'owned', state: 'edition' });
    expect(found('The Dispossessed', ['Ursula K. Le Guin'])).toMatchObject({ tone: 'maybe', state: 'likely' });
    expect(found('Emma', ['Jane Austen'])).toMatchObject({ tone: 'missing', heading: 'Not in the collection yet' });
    expect(isbnVerdict(cat, '9780143111597', null)).toMatchObject({ tone: 'unsure', state: 'checking' });
    expect(isbnVerdict(cat, '9780143111597', { kind: 'unknown' }).heading).toBe('ISBN not recognised');
    expect(isbnVerdict(cat, '9780143111597', { kind: 'failed' }).heading).toBe('Couldn’t check this ISBN');
  });

  const doc = { key: '/works/OL59800W', title: 'The Left Hand of Darkness', author_name: ['Ursula K. Le Guin'] };
  const reply = (body: unknown, status = 200) =>
    (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;

  it('reads an Open Library reply', () => {
    expect(parseLookup({ docs: [doc] })).toEqual({
      kind: 'found',
      book: { workKey: 'OL59800W', title: doc.title, authors: doc.author_name },
    });
    expect(parseLookup({ docs: [] })).toEqual({ kind: 'unknown' });
    expect(parseLookup({ error: 'no' })).toBeNull();
  });
  it('remembers answers but asks again after a failure', async () => {
    expect((await lookupIsbn('9780143111597', reply({}, 503))).kind).toBe('failed');
    expect(knownLookup('9780143111597')).toBeNull();
    expect((await lookupIsbn('9780143111597', reply({ docs: [doc] }))).kind).toBe('found');
    expect((await lookupIsbn('9780143111597', reply({}, 503))).kind).toBe('found');
  });
});

describe('series levels', () => {
  const s = (name: string) => [...cat.series.values()].find((v) => v.name === name)!;
  it('full: the published list names missing books', () => {
    const m = s('The Murderbot Diaries');
    expect(m.level).toBe('full');
    expect(m.summary).toBe('4 of 7 on the shelf');
    expect(m.rows.map((r) => [r.n, r.owned])).toEqual([
      ['1', true], ['2', true], ['3', false], ['4', true], ['5', true], ['6', false], ['7', false],
    ]);
    expect(m.rows.find((r) => !r.owned)!.workId).toBeNull();
    const ne = cat.works.find((w) => w.title === 'Network Effect')!;
    expect(seriesCard(m, ne)).toEqual({
      heading: 'Book 5 of The Murderbot Diaries',
      sub: '4 of 7 on the shelf · see which are missing',
    });
  });
  it('numbered: gaps below the highest owned number', () => {
    const e = s('Earthsea Cycle');
    expect(e.level).toBe('numbered');
    expect(e.summary).toBe('2 on the shelf · number 2 is missing');
    expect(e.rows.map((r) => [r.n, r.title])).toEqual([
      ['1', 'A Wizard of Earthsea'], ['2', 'Title not in the catalogue'], ['3', 'The Farthest Shore'],
    ]);
    expect(e.note).toMatch(/later books in this series may exist/);
  });
  it('unnumbered: owned books by year, no bar', () => {
    const r = s('Southern Reach');
    expect(r.level).toBe('unnumbered');
    expect(r.hasBar).toBe(false);
    expect(r.rows.every((x) => x.n === null && x.owned)).toBe(true);
  });
  it('fractional numbers sort in place and never count as a gap', () => {
    const arts = structuredClone([home, flat]);
    const w = arts[0].works.find((x) => x.title === 'The Farthest Shore')!;
    w.series_index = '1.5';
    const e = [...buildCatalogue(arts, NOW).series.values()].find((v) => v.name === 'Earthsea Cycle')!;
    expect(e.rows.map((r) => r.n)).toEqual(['1', '1.5']);
    expect(e.missingNumbers).toEqual([]);
  });
});

describe('loading', () => {
  const files: Record<string, unknown> = {
    'http://x/instances.json': '{"slug":"home","url":"/instances/home/catalogue.json"}\n{"slug":"flat","url":"/instances/flat/catalogue.json"}\n{"slug":"gone","url":"/instances/gone/catalogue.json"}\n',
    'http://x/instances/home/catalogue.json': home,
    'http://x/instances/flat/catalogue.json': flat,
  };
  const fakeFetch = (async (url: string) => {
    const body = files[url];
    if (body === undefined) return new Response('nope', { status: 404 });
    return new Response(typeof body === 'string' ? body : JSON.stringify(body));
  }) as unknown as typeof fetch;

  it('parses JSON lines and arrays', () => {
    expect(parseInstances('{"slug":"a","url":"/a"}\n\n# comment\n{"slug":"b","url":"/b"}')).toHaveLength(2);
    expect(parseInstances('[{"slug":"a","url":"/a"}]')).toEqual([{ slug: 'a', url: '/a' }]);
  });

  it('marks a collection that fails as not loaded, and the result as partial', async () => {
    const r = await loadAll({ base: 'http://x/', fetchImpl: fakeFetch, now: NOW });
    expect(r.sources.map((s) => [s.n, s.state])).toEqual([[1, 'loaded'], [2, 'loaded'], [3, 'failed']]);
    expect(r.sources[1].stale).toBe(true); // flat built 2 Nov
    expect(loadedCount(r.sources)).toBe(2);
    expect(isPartial(r)).toBe(true);
    expect(r.catalogue.works.length).toBeGreaterThan(15);
  });

  it('reports a missing instances.json', async () => {
    const r = await loadAll({ base: 'http://y/', fetchImpl: fakeFetch, now: NOW });
    expect(r.listError).toMatch(/404/);
    expect(isPartial(r)).toBe(true);
  });
});

describe('covers', () => {
  it('reads on, small or off from the build setting', () => {
    for (const v of [undefined, '', 'on', 'yes', 'large']) expect(coverMode(v)).toBe('on');
    for (const v of ['small', 'SMALL', ' small ']) expect(coverMode(v)).toBe('small');
    for (const v of ['off', 'OFF', 'false', '0', 'no', ' off ']) expect(coverMode(v)).toBe('off');
  });
  it('asks for smaller covers in small mode', () => {
    expect([coverPixels('on', 'list'), coverPixels('on', 'page')]).toEqual(['M', 'L']);
    expect([coverPixels('small', 'list'), coverPixels('small', 'page')]).toEqual(['S', 'M']);
  });
  it('asks Open Library for the size shown, and for a 404 when unknown', () => {
    expect(coverSrc('https://covers.openlibrary.org/b/id/10519449-L.jpg', 'M')).toBe(
      'https://covers.openlibrary.org/b/id/10519449-M.jpg?default=false',
    );
    expect(coverSrc('https://covers.openlibrary.org/b/isbn/9780441478125-L.jpg?default=true', 'L')).toBe(
      'https://covers.openlibrary.org/b/isbn/9780441478125-L.jpg?default=true',
    );
  });
  it('leaves other hosts and bad URLs alone', () => {
    const g = 'https://books.google.com/books/content?id=x&zoom=1';
    expect(coverSrc(g, 'M')).toBe(g);
    expect(coverSrc('not a url', 'M')).toBe('not a url');
  });
  it('remembers failed covers for the visit', () => {
    const src = 'https://covers.openlibrary.org/b/id/1-M.jpg?default=false';
    expect(coverFailed(src)).toBe(false);
    markCoverFailed(src);
    expect(coverFailed(src)).toBe(true);
  });
});

describe('site settings (VN-09)', () => {
  const defaults = { name: 'Our bookshelf', purpose: 'Default purpose.' };
  const load = (res: Response) => loadSite(defaults, { base: 'https://example.org/books/', fetchImpl: async () => res });

  it('takes the name and purpose, each optional', () => {
    expect(parseSiteSettings({ name: 'Shelves', purpose: 'Ours.' }, defaults)).toEqual({ name: 'Shelves', purpose: 'Ours.' });
    expect(parseSiteSettings({ name: ' Shelves ' }, defaults)).toEqual({ name: 'Shelves', purpose: 'Default purpose.' });
  });
  it('ignores blank and non-string values, and anything but an object', () => {
    for (const x of [{ name: '  ', purpose: 3 }, null, 'Shelves', []]) {
      expect(parseSiteSettings(x, defaults)).toEqual(defaults);
    }
  });
  it('reads site.json beside the page, and falls back if it is missing or broken', async () => {
    let asked = '';
    const got = await loadSite(defaults, {
      base: 'https://example.org/books/#/about',
      fetchImpl: async (url) => {
        asked = String(url);
        return new Response('{"name": "Shelves"}');
      },
    });
    expect(asked).toBe('https://example.org/books/site.json');
    expect(got.name).toBe('Shelves');
    expect(await load(new Response('not found', { status: 404 }))).toEqual(defaults);
    expect(await load(new Response('{name:'))).toEqual(defaults);
  });
});
