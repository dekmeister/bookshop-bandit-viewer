# Bookshop bandit viewer

A read-only website for one question: *is this book already on the shelf?* It
merges the public catalogues published by any number of
[bookshop-bandit](https://github.com/dekmeister/bookshop-bandit) instances and answers as you type, or
from a scanned barcode.

- Spec: [docs/spec.md](docs/spec.md) · design language: [docs/design.md](docs/design.md)
- Data contract and merge rules: `bookshop-bandit/SPEC.md` ("Multiple instances
  and merging") and `bookshop-bandit/schema/public/public.schema.json`

## Development

```sh
npm install
npm run dev          # http://localhost:5173
npm test
npm run build        # → dist/
```

The app has to be served (opening `index.html` from disk gives a blank page).
The dev and preview servers read collections from `VIEWER_DATA`:

| `VIEWER_DATA` | What |
| --- | --- |
| `dev-data/sample` (default) | Two made-up collections, one out of date |
| `dev-data/partial` | The same plus one that fails to load |
| `../bookshop-bandit/fixtures/merge` | bookshop-bandit's three-instance merge fixture |
| `local-data` | Your real collections, laid out like `dev-data/sample` (not committed) |

`npm run sample-data` regenerates `dev-data/`.

Browser checks, against a preview server:

```sh
npm run build && npx vite preview --port 4173 &
npm run screenshots             # every screen state → screenshots/; fails on console or CSP errors
node scripts/scan-check.mjs     # scan flow with a fake camera
```

## Deploying

The build is static files with no inline script or style, so it runs under
`Content-Security-Policy: default-src 'self'` plus `img-src` for covers. Put
`dist/` at the web root next to the collections:

```
/                      index.html, assets/, favicon.svg   (from dist/)
/instances.json        one JSON object per line: {"slug": "...", "url": "/instances/<slug>/catalogue.json"}
/instances/<slug>/     each bookshop-bandit instance publishes here
```

Adding a collection means adding a line to `instances.json`. See
[deploy/](deploy/) for an example list and nginx config.

Build-time settings come from the shell or a `.env` file (copy `.env.example`):

| Variable | Default |
| --- | --- |
| `VITE_SITE_NAME` | `Our bookshelf` |
| `VITE_SITE_PURPOSE` | First sentence of About |
| `VIEWER_IMG_SRC` | `https://covers.openlibrary.org https://archive.org https://*.archive.org` |

## How it works

- `src/data/merge.ts` ports `bookshop_bandit_core.merge`, and
  `tests/merge.test.ts` checks it against bookshop-bandit's
  `expected-merge.json`.
- A merged work's id is its smallest source record id, and a link using any of
  its source ids still resolves.
- A collection counts as not loaded if it fails to fetch or parse, has an
  unsupported schema major version, or repeats another collection's instance id.
- A series can be shown in full when an artefact publishes an optional
  top-level `series` array (`id`, `name`, `match_key`, `entries[]` of `index`,
  `title` and `year`). Without one, it falls back to the numbers the books carry.
- Routes are hash-based (`#/work/<id>`, `#/series/<key>`, `#/author/<key>`,
  `#/browse`, `#/about`, `#/scan`, `#/debug`), so any static host works.
