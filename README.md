# Bookshop bandit viewer

A read-only website for one question: *is this book already on the shelf?* It
merges the public catalogue artefacts published by any number of
[bookshop-bandit](../bookshop-bandit) instances and answers as you type, or from a scanned
barcode.

- Design: [viewer-design-handover.md](viewer-design-handover.md) (option B, Thumb Dock)
- Data contract and merge rules: `bookshop-bandit/SPEC.md` ("Multiple instances and
  merging") and `bookshop-bandit/schema/public/public.schema.json`

## Quick start

```sh
npm install
npm run sample-data        # writes dev-data/ (already present)
npm run dev                # http://localhost:5173, two sample collections
npm test                   # merge parity, search, series, loading
npm run build              # → dist/
```

Opening `index.html` straight from disk gives a blank page: the app has to be
served, by `npm run dev` or any web server.

Real collections don't belong in the repository. Put them in `local-data/`
(ignored), laid out as in `dev-data/sample`, and set `VIEWER_DATA=local-data`.
`deploy/instances.json.example` shows the collection list.

The dev and preview servers serve collections from `VIEWER_DATA`:

| `VIEWER_DATA` | What |
| --- | --- |
| `dev-data/sample` (default) | Two collections: one up to date, one out of date; three series levels |
| `dev-data/partial` | The same plus a third collection that fails to load |
| `../bookshop-bandit/fixtures/merge` | bookshop-bandit's three-instance merge fixture |

## Deploying

The build is static files with no inline script or style, so it runs under
`Content-Security-Policy: default-src 'self'` (VN-06), plus `img-src` for
covers. Put `dist/` at the web root next to the collections:

```
/                      index.html, assets/, favicon.svg   (from dist/)
/instances.json        one JSON object per line: {"slug": "...", "url": "/instances/<slug>/catalogue.json"}
/instances/<slug>/     each bookshop-bandit instance publishes here
```

Adding a collection means adding a line to `instances.json`. See
[deploy/nginx.conf.example](deploy/nginx.conf.example) for headers and caching.

Build-time settings, from the shell or a `.env` file (copy `.env.example`):

| Variable | Default |
| --- | --- |
| `VITE_SITE_NAME` | `Our bookshelf` |
| `VITE_SITE_PURPOSE` | First sentence of About |
| `VIEWER_IMG_SRC` | `https://covers.openlibrary.org https://archive.org https://*.archive.org` (Open Library covers redirect to archive.org) |

## Layout

| Path | What |
| --- | --- |
| `src/data/merge.ts` | Port of `bookshop_bandit_core.merge`; `tests/merge.test.ts` checks it against bookshop-bandit's `expected-merge.json` |
| `src/data/catalogue.ts` | Read model: stable work ids, display fields, author index |
| `src/data/search.ts` | Exact, typo-tolerant and ISBN search; banner text |
| `src/data/series.ts` | Series levels (full, numbered, unnumbered) and their wording |
| `src/data/load.ts` | Fetches `instances.json` and the artefacts; per-collection status |
| `src/ui/` | The ten design components (AnswerBanner, PartialNote, SearchDock, ResultRow, Cover/CoverPlaceholder, StatusPill, OwnedPill, SeriesRow, SeriesBar, Nav = TabBar/Rail) |
| `src/screens/` | Search, Detail, Series, Browse (and Author), About, Scan, Debug |
| `scripts/` | Sample data, screenshots of every designed state, scan-flow check |

Routes are hash-based (`#/work/<id>`, `#/series/<key>`, `#/author/<key>`,
`#/browse`, `#/about`, `#/scan`, `#/debug`), so any static host works.

## Checks beyond unit tests

```sh
npm run build && npx vite preview --port 4173 &
npm run screenshots        # every board's state at device size → screenshots/; fails on console/CSP errors
node scripts/scan-check.mjs   # scan flow with Chromium's fake camera and a stubbed BarcodeDetector
```

## Decisions taken where the design left room

- **Work ids.** A merged work has no id of its own, so the viewer uses the
  smallest source record id (`source_ids[0]`); a link with any source id of the
  work still resolves.
- **Live region.** The banner updates on every keystroke; screen readers hear
  its heading and count through a separate polite live region, at most every
  500 ms (VN-04).
- **Partial data.** A collection counts as not loaded if it fails to fetch or
  parse, has an unsupported schema major, or repeats another's instance id.
  The note reads "One / Some collections didn’t load…", or "The collection
  didn’t load, so this can’t be checked" when none did.
- **Fuzzy matches** count as owned with "Closest match for “…”" (open question 3).
- **Full series level** reads the proposed optional top-level `series` array
  (`id`, `name`, `match_key`, `entries[]` of `index`, `title`, `year`). The
  sample "flat" collection publishes one for The Murderbot Diaries; bookshop-bandit
  doesn't yet (open question 1).
- **Formats** are shown as Hardback / Paperback whatever the provider wrote;
  filters are by format and by `genre` tags.
- **Not built:** VW-10 offline and VW-12 dark theme (Could, no screens). VW-11
  author pages reuse the Browse list; VW-13 is the "Technical details" page,
  linked from About.
