# Bookshop bandit viewer

A read-only website for one question: *is this book already on the shelf?* It
merges the public catalogues published by any number of
[bookshop-bandit](https://github.com/dekmeister/bookshop-bandit) instances and answers as you type, or
from a scanned barcode.

- Spec: [docs/spec.md](docs/spec.md) · design language: [docs/design.md](docs/design.md)
- Data contract and merge rules: `bookshop-bandit/docs/spec.md` ("Multiple instances
  and merging") and `bookshop-bandit/schema/public/public.schema.json`

## Screenshots

On a tablet or desktop, results and the chosen book sit side by side:

![Searching "le guin" on a tablet: a green "Already on the shelf" banner over four matching books, with The Left Hand of Darkness open alongside](docs/images/tablet-search-detail.png)

On a phone: a search that finds books, one that doesn't, a book, and a series
showing which volumes are missing.

<p>
  <img src="docs/images/phone-search-found.png" width="200" alt="Search for &quot;le guin&quot;: Already on the shelf, 4 books match">
  <img src="docs/images/phone-search-not-found.png" width="200" alt="Search for &quot;the lathe of heaven&quot;: Not in the collection yet, with suggestions to try">
  <img src="docs/images/phone-book.png" width="200" alt="Network Effect by Martha Wells: On the shelf, book 5 of The Murderbot Diaries, 4 of 7 on the shelf">
  <img src="docs/images/phone-series.png" width="200" alt="The Murderbot Diaries: 4 of 7 on the shelf, with books 3, 6 and 7 marked not on the shelf">
</p>

All screenshots use the made-up sample collections in `dev-data/sample`. To
refresh them, run `npm run screenshots` (below) and copy `B-iPad`, `B-Search`,
`B-Search-NotFound`, `B-Detail-Cover` and `B-Series` into `docs/images/`, scaled
to 1180 and 390 px wide.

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

The viewer and the collections are published separately. The build is static
files with no inline script or style, so it runs under
`Content-Security-Policy: default-src 'self'` plus `img-src` for covers and
`connect-src` for the ISBN lookup. A site
directory holds:

```
index.html, assets/, favicon.svg   the viewer, from a release
site.json                          optional: the site's name and purpose
instances.json                     one line per collection: {"slug": "...", "url": "instances/<slug>/catalogue.json"}
instances/<slug>/                  each bookshop-bandit instance publishes here
```

`url` is resolved against `instances.json`, so relative paths work wherever the
site is, including a subfolder.

### Naming the site

A release is already built, so the name is set on the host. Create `site.json`
in the site directory (see [deploy/site.json.example](deploy/site.json.example)):

```json
{"name": "Our bookshelf", "purpose": "The books we own, so you don't buy one twice."}
```

`name` is the tab title and the heading on a phone's search screen; `purpose` is
the first sentence of About. Either can be left out. A file that is missing or
isn't valid JSON leaves the defaults.

`update-viewer.sh` leaves `site.json` alone. Copies of the script from before
`site.json` existed delete it, so fetch the current one first.

### Releasing the viewer

On an up-to-date `main`:

```sh
npm version patch            # or minor, major: bumps package.json, commits, tags
git push --follow-tags
```

A `vX.Y.Z` tag starts [the release workflow](.github/workflows/release.yml),
which tests, builds and attaches `viewer.tar.gz` and its checksum to a GitHub
release. Pushes without a tag build nothing, and the build fails if the tag does
not match `package.json`.

### Installing on the web host

[deploy/update-viewer.sh](deploy/update-viewer.sh) needs curl, tar, sha256sum
and rsync, but no Node. Copy it to the host once, outside the web root:

```sh
curl -fsSLO https://raw.githubusercontent.com/dekmeister/bookshop-bandit-viewer/main/deploy/update-viewer.sh
sh update-viewer.sh <site-directory>            # latest release
sh update-viewer.sh <site-directory> v0.1.0     # a given one, e.g. to roll back
```

It leaves `site.json`, `instances.json` and `instances/` alone. The release includes
[deploy/htaccess](deploy/htaccess) as `.htaccess` for Apache hosts; for nginx,
see [deploy/nginx.conf.example](deploy/nginx.conf.example).

### Publishing a collection

This is done by `bookshop-bandit`, not from this repository. Once per
collection, create `instances/<slug>/` on the host, add its line to
`instances.json`, and add an output to the instance's `config.toml`:

```toml
[[publish.outputs]]
name = "web"
format = "json"
target = "rsync:<user@host>:<site-directory>/instances/<slug>/"
```

Then `bookshop-bandit publish` uploads the catalogue. The slug appears in the
public URL and in the catalogue file.

### Build settings

Build-time settings come from the shell or a `.env` file (copy `.env.example`).
The name and purpose here are defaults that `site.json` overrides:

| Variable | Default |
| --- | --- |
| `VITE_SITE_NAME` | `Our bookshelf` |
| `VITE_SITE_PURPOSE` | First sentence of About |
| `VITE_COVERS` | `on`; `small` asks for smaller covers to save bandwidth; `off` shows placeholders and requests nothing from Open Library |
| `VITE_ISBN_LOOKUP` | `on`; `off` never asks Open Library about an ISBN that isn't on the shelf |
| `VIEWER_IMG_SRC` | `https://covers.openlibrary.org https://archive.org https://*.archive.org` (empty when `VITE_COVERS=off`) |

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
- The only requests to other sites go to Open Library: cover images, and one
  lookup for an ISBN that no book on the shelf has, to get its title and author
  and suggest similar books (the same Open Library work counts as another
  edition). Batch lookups and API keys belong to bookshop-bandit, which stores
  each cover by Open Library cover id: those URLs are not rate-limited, unlike
  covers by ISBN. Covers load lazily, at Open Library's medium size in lists and
  large on a book's page, and one that fails is not asked for again in that
  visit. Build with `VITE_COVERS=small` for Open Library's small size in lists
  and medium on a book's page, or `VITE_COVERS=off` to request none. About
  credits Open Library, as it asks, whenever covers or the lookup are on.
