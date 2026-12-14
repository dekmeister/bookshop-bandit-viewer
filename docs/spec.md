# Book catalogue: viewer spec

Dec 13, 2026

## Purpose and scope

A public, read-only website that answers one question: *is this book already on
the shelf?* The typical user is a friend or relative standing in a bookshop,
deciding on a gift. The site combines the catalogues published by any number of
[bookshop-bandit](https://github.com/dekmeister/bookshop-bandit) instances and
answers as you type a title, author, series or ISBN, or scan the barcode.

**In scope**

- Loading and merging the published catalogues in the browser
- Search, the owned / not found answer, book detail, series, browse, author
  pages and barcode scanning
- Collection status, and warnings when the data is incomplete
- Static hosting: no server code, no accounts

**Out of scope**

- Editing the catalogue, and anything a bookshop-bandit instance does
  (ingestion, publishing, visibility). The viewer only sees what is published.
- Showing where a book is kept or who owns it
- Lending, wish lists, reviews

## Data contract

bookshop-bandit defines the contract, and this spec doesn't repeat it:

- The artefact format: `bookshop-bandit/schema/public/public.schema.json`
- Merge keys, field conflicts and edge cases: `bookshop-bandit/docs/spec.md`,
  "Multiple instances and merging" (SC-05)

The viewer reads `instances.json` from its own origin: one JSON object per line,
`{"slug": "...", "url": "..."}`. It then fetches each artefact and merges them
with the same rules as `bookshop_bandit_core.merge`. It accepts schema major 1
and ignores unknown fields. It skips an artefact with another major version,
rejects a second artefact with an instance id it has already seen, and marks a
collection as out of date when its `built_at` is over 30 days old.

An artefact may also carry an optional top-level `series` array (`id`, `name`,
`match_key`, `entries[]` of `index`, `title` and `year`). When it does, the
series view can show the books that aren't owned.

## Requirements

Priority: **Must** for the site to be useful at all, **Should** for a good
experience, **Could** if worthwhile.

### Features

| ID | Requirement | Priority | Verification |
| --- | --- | --- | --- |
| VW-01 | Search shall match titles, authors, series and ISBNs (10 or 13 digits) as the user types, with no submit step. | Must | Test |
| VW-02 | An answer banner shall say plainly whether the book is owned (for an ISBN that isn't on the shelf, see VW-14). A typo-tolerant match counts as owned but says "Closest match". An ISBN is an exact lookup, never fuzzy. "Not found" shows only once the query has three or more characters; before that, a query with no match says there are no results yet. | Must | Test |
| VW-03 | Each book shall have a detail page showing its title, authors, year, editions and formats, cover or a generated placeholder, and series. Any source record id of the work shall open it. | Must | Screenshot check |
| VW-04 | Browse shall list every book, grouped under headings for the current sort (letter, or decade by year). | Should | Screenshot check |
| VW-05 | About shall state what the site is for and show each collection's status (loaded, out of date, didn't load) and its update date, naming collections only by number. | Must | Screenshot check |
| VW-06 | If any collection failed to load, every "not found" answer shall warn that it may be incomplete, and the status pill shall show how many collections loaded. | Must | Test |
| VW-07 | The user shall be able to scan an EAN-13 book barcode with the camera. If the camera is refused or missing, the site returns to search with a hint to type the ISBN. | Should | Scan-flow check |
| VW-08 | A series view shall show the owned books in order and only as much else as the data supports: the whole series if it's published, gaps by number, or owned books only. | Should | Test |
| VW-09 | Browse shall sort by title, author or year and filter by format and genre. | Should | Screenshot check |
| VW-10 | The site shall work offline with the last data it loaded. | Could | Manual |
| VW-11 | Each author shall have a page listing their books. | Could | Screenshot check |
| VW-12 | The site shall offer a dark theme. | Could | Manual |
| VW-13 | A technical details page, linked from About only, shall show each collection's load state and the merge report (skipped, rejected, stale, conflicts, fuzzy matches). | Could | Inspection |
| VW-14 | When no book has a searched or scanned ISBN, the site shall look up its title and author at Open Library and word the banner by the result: another edition is on the shelf (same Open Library work); it may be (same title and author); not in the collection, listing any similar titles; ISBN not recognised (Open Library doesn't know it); or couldn't check (the lookup failed, with a retry). Until the lookup answers, the banner shall not say no. Built with `VITE_ISBN_LOOKUP=off`, nothing is looked up and the answer is the exact ISBN one. | Should | Test + screenshot check |

### Non-functional

| ID | Requirement | Priority | Verification |
| --- | --- | --- | --- |
| VN-01 | The build shall be static files that work on any static host, with hash-based routes and no server-side code. | Must | Inspection |
| VN-02 | The answer shall update on every keystroke, with no noticeable delay on a mid-range phone for a few thousand books. | Must | Manual |
| VN-03 | The merge shall match `bookshop_bandit_core.merge` exactly on bookshop-bandit's merge fixture. | Must | Test: parity with `expected-merge.json` |
| VN-04 | The site shall meet WCAG 2.2 AA, stay usable at 200% text zoom, and announce answers through a live region at most every 500 ms. | Must | Screenshot check + manual |
| VN-05 | The site shall set no cookies, use no analytics or accounts, and make no third-party requests except for cover images and the Open Library lookup of an ISBN that isn't on the shelf (VW-14). | Must | Inspection |
| VN-06 | The site shall run under `Content-Security-Policy: default-src 'self'`, plus `img-src` for cover hosts and `connect-src` for the ISBN lookup, with no inline script or style. | Must | Screenshot check (fails on CSP errors) |
| VN-07 | Layouts shall suit phones first and scale to tablets and desktops, keeping search within thumb reach. | Must | Screenshot check |
| VN-08 | The main interface shall never use the words instance, artefact, source or merge, and shall never name a collection by place. | Must | Inspection |
| VN-09 | The site name and purpose shall be settable without code changes: in an optional `site.json` in the site folder, so a prebuilt release can be named, with build-time defaults. | Should | Inspection |
| VN-10 | The project shall be released under the MIT licence. | Must | Inspection |
| VN-11 | Cover requests shall be light on the hosts that serve them: none when the site is built with `VITE_COVERS=off`, lazily loaded, at a size that suits where they are shown (smaller with `VITE_COVERS=small`), and not repeated after a failure in the same visit. When covers are shown, About shall credit Open Library with a link. | Must | Test + inspection |

## Verification

| Method | How |
| --- | --- |
| Test | `npm test` (Vitest) |
| Screenshot check | `npm run screenshots` against a built preview: captures every screen state at device size and fails on console or CSP errors |
| Scan-flow check | `node scripts/scan-check.mjs`, with a fake camera and a stubbed `BarcodeDetector` |

The design language is in [design.md](design.md).
