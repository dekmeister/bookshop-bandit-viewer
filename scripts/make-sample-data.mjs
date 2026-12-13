#!/usr/bin/env node
/**
 * Writes sample collections for development into dev-data/:
 *
 *   dev-data/sample/   two collections ("home", built today; "flat", built
 *                      2 Nov 2026 so it shows as out of date)
 *   dev-data/partial/  the same two plus a third that fails to load
 *
 * Series coverage: The Murderbot Diaries has a published full list (the
 * proposed top-level `series` array) → "full"; Earthsea has indices 1 and 3
 * → "numbered" with a gap; Southern Reach has no indices → "unnumbered".
 * All data is sample data. Run: npm run sample-data
 */
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../dev-data/', import.meta.url).pathname;

const uuid = (seed) => {
  const h = createHash('sha256').update(seed).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-7${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
const fold = (s) =>
  s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const titleKey = (t) => fold(t).replace(/^(the|a|an) /, '');
const sortName = (n) => {
  const parts = n.split(' ');
  if (parts.length < 2) return n;
  const particles = ['Le', 'St.', 'García'];
  let i = parts.length - 1;
  while (i > 1 && particles.includes(parts[i - 1])) i--;
  return `${parts.slice(i).join(' ')}, ${parts.slice(0, i).join(' ')}`;
};
const isbn10of = (isbn13) => {
  if (!isbn13.startsWith('978')) return null;
  const core = isbn13.slice(3, 12);
  let s = 0;
  for (let i = 0; i < 9; i++) s += Number(core[i]) * (10 - i);
  const c = (11 - (s % 11)) % 11;
  return core + (c === 10 ? 'X' : String(c));
};
const ol = (isbn) => `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg`;

// [title, authors[], year, series?, index?, isbn13, format, publisher, genre, olWork?, cover?]
const BOOKS = {
  home: [
    ['Jonathan Strange & Mr Norrell', ['Susanna Clarke'], 2004, null, null, '9780747579885', 'Hardcover', 'Bloomsbury', 'Fantasy', 'OL5730179W'],
    ['Piranesi', ['Susanna Clarke'], 2020, null, null, '9781526622426', 'Hardcover', 'Bloomsbury Publishing', 'Fantasy', 'OL20893680W'],
    ['The Name of the Rose', ['Umberto Eco'], 1980, null, null, '9780099466031', 'Paperback', 'Vintage', 'Literary fiction'],
    ['One Hundred Years of Solitude', ['Gabriel García Márquez'], 1967, null, null, '9780141184999', 'Paperback', 'Penguin Classics', 'Literary fiction'],
    ['Klara and the Sun', ['Kazuo Ishiguro'], 2021, null, null, '9780571364879', 'Hardcover', 'Faber & Faber', 'Literary fiction'],
    ['The Remains of the Day', ['Kazuo Ishiguro'], 1989, null, null, '9780571258246', 'Paperback', 'Faber & Faber', 'Literary fiction'],
    ['The Dispossessed', ['Ursula K. Le Guin'], 1974, null, null, '9781473228245', 'Paperback', 'Gollancz', 'Science fiction'],
    ['The Left Hand of Darkness', ['Ursula K. Le Guin'], 1969, null, null, '9780441478125', 'Paperback', 'Ace Books', 'Science fiction'],
    ['A Wizard of Earthsea', ['Ursula K. Le Guin'], 1968, 'Earthsea Cycle', '1', '9780141354910', 'Paperback', 'Puffin', 'Fantasy'],
    ['The Farthest Shore', ['Ursula K. Le Guin'], 1972, 'Earthsea Cycle', '3', '9781481465816', 'Paperback', 'Saga Press', 'Fantasy'],
    ['All Systems Red', ['Martha Wells'], 2017, 'The Murderbot Diaries', '1', '9780765397539', 'Paperback', 'Tor.com Publishing', 'Science fiction'],
    ['Artificial Condition', ['Martha Wells'], 2018, 'The Murderbot Diaries', '2', '9781250186928', 'Paperback', 'Tor.com Publishing', 'Science fiction'],
    ['Exit Strategy', ['Martha Wells'], 2018, 'The Murderbot Diaries', '4', '9781250185464', 'Paperback', 'Tor.com Publishing', 'Science fiction'],
    ['Station Eleven', ['Emily St. John Mandel'], 2014, null, null, '9781447268970', 'Paperback', 'Picador', 'Literary fiction'],
    ['Good Omens', ['Neil Gaiman', 'Terry Pratchett'], 1990, null, null, '9780552171892', 'Paperback', 'Corgi', 'Fantasy'],
  ],
  flat: [
    ['Piranesi', ['Susanna Clarke'], 2020, null, null, '9781526622433', 'Paperback', 'Bloomsbury', 'Fantasy', 'OL20893680W'],
    ['Network Effect', ['Martha Wells'], 2020, 'The Murderbot Diaries', '5', '9781250229861', 'Hardcover', 'Tor.com Publishing', 'Science fiction', null, true],
    ['Sea of Tranquility', ['Emily St. John Mandel'], 2022, null, null, '9781529083507', 'Hardcover', 'Picador', 'Literary fiction'],
    ['Cloud Atlas', ['David Mitchell'], 2004, null, null, '9780340822784', 'Paperback', 'Sceptre', 'Literary fiction', 'OL15315838W'],
    ['Annihilation', ['Jeff VanderMeer'], 2014, 'Southern Reach', null, '9780008139100', 'Paperback', 'Fourth Estate', 'Science fiction'],
    ['Authority', ['Jeff VanderMeer'], 2014, 'Southern Reach', null, '9780008139117', 'Paperback', 'Fourth Estate', 'Science fiction'],
  ],
};

const MURDERBOT = {
  id: uuid('series:murderbot'),
  name: 'The Murderbot Diaries',
  match_key: 'murderbot diaries',
  ol_series_key: null,
  entries: [
    { index: '1', title: 'All Systems Red', year: 2017 },
    { index: '2', title: 'Artificial Condition', year: 2018 },
    { index: '3', title: 'Rogue Protocol', year: 2018 },
    { index: '4', title: 'Exit Strategy', year: 2018 },
    { index: '5', title: 'Network Effect', year: 2020 },
    { index: '6', title: 'Fugitive Telemetry', year: 2021 },
    { index: '7', title: 'System Collapse', year: 2023 },
  ],
};

function artefact(slug, displayName, builtAt, books, extra = {}) {
  const instId = uuid(`instance:${slug}`);
  const works = books.map(([title, authors, year, series, index, isbn, format, publisher, genre, olWork, cover]) => {
    const wid = uuid(`${slug}:work:${title}`);
    return {
      id: wid,
      title,
      subtitle: null,
      first_published_year: year,
      language: 'eng',
      ol_work_key: olWork ?? null,
      wikidata_qid: null,
      series: series ? { id: uuid(`series:${series}`), name: series, ol_series_key: null } : null,
      series_index: index,
      tags: { genre: [genre] },
      authors: authors.map((name, position) => ({
        id: uuid(`${slug}:author:${name}`),
        name,
        sort_name: sortName(name),
        ol_author_key: null,
        wikidata_qid: null,
        role: 'author',
        position,
        match_key: fold(name),
      })),
      editions: [
        {
          id: uuid(`${slug}:edition:${isbn}`),
          isbn13: isbn,
          isbn10: isbn10of(isbn),
          year,
          format,
          pages: null,
          language: 'eng',
          cover_url: cover ? ol(isbn) : null,
          copy_count: 1,
          publishers: [
            { id: uuid(`${slug}:publisher:${publisher}`), name: publisher, wikidata_qid: null, role: 'publisher', match_key: fold(publisher) },
          ],
        },
      ],
      match_keys: { isbn13: [isbn], title_author: `${titleKey(title)}|${fold(authors[0])}` },
    };
  });
  return {
    schema_version: '1.0.0',
    instance: {
      id: instId,
      slug,
      display_name: displayName,
      built_at: builtAt,
      schema_version: '1.0.0',
      generator_version: '0.1.0',
      normaliser_version: '1.0.0',
    },
    counts: { works: works.length, editions: works.length },
    works,
    ...extra,
  };
}

const home = artefact('home', 'Home', '2026-12-13T06:00:00Z', BOOKS.home);
const flat = artefact('flat', 'Flat', '2026-11-02T09:00:00Z', BOOKS.flat, { series: [MURDERBOT] });

function writeSet(dir, lines, arts) {
  rmSync(dir, { recursive: true, force: true });
  for (const a of arts) {
    const d = join(dir, 'instances', a.instance.slug);
    mkdirSync(d, { recursive: true });
    writeFileSync(join(d, 'catalogue.json'), JSON.stringify(a, null, 1) + '\n');
  }
  writeFileSync(join(dir, 'instances.json'), lines.map((l) => JSON.stringify(l)).join('\n') + '\n');
}

const line = (slug) => ({ slug, url: `/instances/${slug}/catalogue.json` });
writeSet(join(root, 'sample'), [line('home'), line('flat')], [home, flat]);
writeSet(join(root, 'partial'), [line('home'), line('flat'), line('storage')], [home, flat]);
console.log(`wrote ${join(root, 'sample')} and ${join(root, 'partial')}`);
