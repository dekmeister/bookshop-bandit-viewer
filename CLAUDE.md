# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A static, read-only site (Vite + TypeScript + Preact) answering one question: *is this book already on the shelf?* It fetches the public catalogue artefacts published by any number of sibling `../bookshop-bandit` instances, merges them in the browser, and searches the result as you type or from a scanned barcode. No backend.

Authorities, in order:
- `../bookshop-bandit/docs/spec.md` ("Multiple instances and merging") and `../bookshop-bandit/schema/public/public.schema.json`: data contract and merge rules.
- `docs/spec.md`: what the viewer must do, as VW-xx (features) and VN-xx (non-functional) requirements. Code comments cite these IDs.
- `docs/design.md`: the design language (principles, colour roles, components, layout, voice, accessibility). Exact values live in `src/styles/tokens.css` and the components themselves.
- README "How it works": choices already made (work ids, what counts as not loaded, the optional `series` array). Don't re-decide these.

## How we work

- **Branch per piece of work.** Never develop on `main`. Start a branch named for the work (`git switch -c <topic>`) before changing anything.
- **Commits group related work.** One commit per coherent group of changes (a feature, a refactor, a docs pass), not one per edit. `main` should not collect a trail of tiny commits.
- **Merge after the user reviews.** When the work is done and the user has reviewed it, merge to `main` and delete the branch. Before merging, either keep the branch's commits or squash them into one, whichever is simpler. Keep them if each already stands on its own; squash if they're fixups of one change.
- **Other agents may be working in this repo at the same time.** Stage and commit only files you changed yourself (`git add <paths>`, never `git add -A` or `git add .`). Check `git status` and `git branch` before switching branches, stashing, resetting or merging, and don't touch another agent's changes or branch. If work overlaps, say so (to the user, or to the other session via SendMessage) rather than overwriting it.
- The user's global rule still applies: run `git add`, `git commit`, `git push` and merges only when the user asks for that step.

## Commands

```sh
npm run dev                      # http://localhost:5173, serves collections from VIEWER_DATA
npm test                         # vitest run (tests/*.test.ts, node environment)
npx vitest run tests/merge.test.ts            # one file
npx vitest run -t "rejects a second artefact" # one test by name
npm run typecheck                # tsc --noEmit (no separate linter)
npm run build                    # typecheck + vite build → dist/
npm run sample-data              # regenerate dev-data/ from scripts/make-sample-data.mjs
```

Browser checks (need a built preview server running on 4173):

```sh
npm run build && npx vite preview --port 4173 &
npm run screenshots              # every designed state → screenshots/; FAILS on console errors, incl. CSP violations
node scripts/scan-check.mjs      # scan flow with a fake camera and stubbed BarcodeDetector
```

`VIEWER_DATA` picks the data the dev/preview server serves: `dev-data/sample` (default), `dev-data/partial` (one collection fails to load), or `../bookshop-bandit/fixtures/merge`.

## Releases and deployment

Full steps are in README "Deploying".

- A release is a semver tag: `npm version patch|minor|major` on `main`, then `git push --follow-tags`. `.github/workflows/release.yml` builds only on `vX.Y.Z` tags and checks the tag against `package.json`, whose version the app shows. Tagging and pushing are the user's call, like any push.
- The web host installs a release with `deploy/update-viewer.sh`, run there by the user. The host has no build step. `deploy/htaccess` ships in the release and must keep `camera=(self)`, or scanning breaks.
- Collection data is published by `bookshop-bandit publish`, never from this repo. Don't add a deploy or upload script here.
- The repo is public: keep host names, accounts and server paths out of it.

## Architecture

**Data pipeline** (`src/data/`, pure functions, all unit-tested):
`load.ts` fetches `instances.json` (one JSON object per line: `{slug, url}`) then each artefact → `catalogue.ts` `buildCatalogue` calls `merge.ts` and builds the read model (works with stable ids, `byId`, author index, series via `series.ts`) → `search.ts` answers queries (exact, typo-tolerant, ISBN) and produces banner text. `load.ts` also produces per-collection status (`loaded | failed | skipped | rejected`, plus stale) that drives the partial-data warnings.

**`merge.ts` is a line-for-line port of the Python `bookshop_bandit_core.merge`.** `tests/merge.test.ts` asserts exact parity with `tests/fixtures/merge/expected-merge.json`, which is copied from bookshop-bandit (regenerate there with `uv run python scripts/make_merge_fixture.py`, then copy). Change the Python first, then port; don't change merge semantics here alone. Viewer-only additions go behind the `extras: true` option.

**UI**: `src/app.tsx` holds app state (load result, query, scan hint) and provides it via `AppContext` (`src/state.ts`, `useApp()`). Layout switches at 900 px: below, one column with bottom tab bar; above, left rail and two panes (search + detail side by side). Routing is hash-based (`src/lib/router.ts`: `#/work/<id>`, `#/series/<key>`, `#/author/<key>`, `#/browse`, `#/about`, `#/scan`, `#/debug`) so any static host works. `src/ui/` holds the design-system components listed in `docs/design.md`; `src/screens/` the pages.

**Dev data serving**: a plugin in `vite.config.ts` serves `/instances.json` and `/instances/<slug>/catalogue.json` from `VIEWER_DATA` (also accepting `<slug>.json`, the bookshop-bandit fixture layout). Nothing from it is copied into `dist/`.

## Constraints that are easy to break

- **Strict CSP.** The build must run under `default-src 'self'` (plus `img-src` for covers, set by `VIEWER_IMG_SRC`, and `connect-src` for the Open Library ISBN lookup, `src/data/lookup.ts`). No inline `<script>`/`<style>` or `style="…"` in HTML, no `data:` fonts or scripts, and assets stay as files (`assetsInlineLimit: 0`). The CSP meta tag is injected only at build, so violations show up in `npm run screenshots`, not `npm run dev`.
- **Wording.** The main UI never says "instance", "artefact", "source" or "merge", and collections are "Collection 1", "Collection 2", never named by place. Wording follows the Voice section of `docs/design.md`. The banner must never say "not in the collection" without the partial-data warning if any collection failed.
- **Real collections stay out of git.** The GitHub repo is public. Real data goes in `local-data/` (ignored; run with `VIEWER_DATA=local-data`); `dev-data/` holds only made-up sample data.
- Build-time settings (`VITE_SITE_NAME`, `VITE_SITE_PURPOSE`, `VITE_ISBN_LOOKUP`, `VIEWER_IMG_SRC`, `VIEWER_DATA`) come from the shell or `.env` (see `.env.example`); `VITE_` values end up in the public site. A `site.json` in the site folder overrides the name and purpose at run time (`src/data/site.ts`).
