# Book catalogue viewer: design handover (option B)

Dec 13, 2026

This is the build reference for the viewer site's interface, using design direction B (Thumb Dock): search docked at the bottom of the phone screen, a tab bar, and an answer banner that states plainly whether a book is owned. It sits alongside the viewer site spec, which remains the authority on data, merge behaviour and non-functional requirements.

## Screen inventory

There are 16 boards on the **B · Handover** page of the [design canvas](https://claude.ai/artifact/WTafRNTif22hKJwkBVZsw9). Each screen is fixed at its device size. Use the canvas for pixel reference and this doc for rules. All book data shown is sample data.

| Screen | Artboard | Spec features | States shown |
| --- | --- | --- | --- |
| Tokens and components | [B-Tokens](https://claude.ai/artifact/WTafRNTif22hKJwkBVZsw9#artboard-B-Tokens) | All | Colours, type, spacing, core components |
| Search, empty | [B-Search-Empty](https://claude.ai/artifact/WTafRNTif22hKJwkBVZsw9#artboard-B-Search-Empty) | VW-01 | First load, field focused |
| Search, owned | [B-Search](https://claude.ai/artifact/WTafRNTif22hKJwkBVZsw9#artboard-B-Search) | VW-01, VW-02 | Results as you type; the `answer` tweak switches it between owned, not found and partial |
| Search, not found | [B-Search-NotFound](https://claude.ai/artifact/WTafRNTif22hKJwkBVZsw9#artboard-B-Search-NotFound) | VW-02 | No match, every source loaded |
| Search, not found with partial data | [B-Search-Partial](https://claude.ai/artifact/WTafRNTif22hKJwkBVZsw9#artboard-B-Search-Partial) | VW-02, VW-05 | No match while a source failed to load |
| Book detail, no cover | [B-Detail](https://claude.ai/artifact/WTafRNTif22hKJwkBVZsw9#artboard-B-Detail) | VW-03 | Generated cover placeholder; no series |
| Book detail, with cover | [B-Detail-Cover](https://claude.ai/artifact/WTafRNTif22hKJwkBVZsw9#artboard-B-Detail-Cover) | VW-03, VW-08 | Cover image slot; series summary card |
| Series | [B-Series](https://claude.ai/artifact/WTafRNTif22hKJwkBVZsw9#artboard-B-Series) | VW-08 | The `data` tweak switches it between full, numbered and unnumbered data (see Series view) |
| Browse | [B-Browse](https://claude.ai/artifact/WTafRNTif22hKJwkBVZsw9#artboard-B-Browse) | VW-04, VW-09 | Compact rows grouped by letter; sort control; filter button |
| About and status | [B-About](https://claude.ai/artifact/WTafRNTif22hKJwkBVZsw9#artboard-B-About) | VW-05 | One source loaded, one out of date |
| Scan, camera permission | [B-Scan](https://claude.ai/artifact/WTafRNTif22hKJwkBVZsw9#artboard-B-Scan) | VW-07 | Before the browser asks for the camera |
| Scan, scanning | [B-Scan-Scanning](https://claude.ai/artifact/WTafRNTif22hKJwkBVZsw9#artboard-B-Scan-Scanning) | VW-07 | Live camera with viewfinder |
| Scan, result | [B-Scan-Result](https://claude.ai/artifact/WTafRNTif22hKJwkBVZsw9#artboard-B-Scan-Result) | VW-07, VW-02 | ISBN matched; bottom sheet with answer |
| Search and detail, iPad landscape | [B-iPad](https://claude.ai/artifact/WTafRNTif22hKJwkBVZsw9#artboard-B-iPad) | VW-01 to VW-03 | Two panes; selected result highlighted |
| Series, iPad landscape | [B-Series-iPad](https://claude.ai/artifact/WTafRNTif22hKJwkBVZsw9#artboard-B-Series-iPad) | VW-08 | Full list plus a "not on the shelf yet" panel |
| Browse, desktop | [B-Browse-Desktop](https://claude.ai/artifact/WTafRNTif22hKJwkBVZsw9#artboard-B-Browse-Desktop) | VW-04, VW-09 | Cover grid, sort, filter chips |

No screens are drawn for Could features VW-10 (offline), VW-11 (author pages), VW-12 (dark theme) or VW-13 (debug view). An author page reuses the Browse list, filtered to one author.

## Design tokens

The palette is a cool neutral ground with one blue accent for actions. Green and orange are reserved for the answer states. Every text pairing meets WCAG 2.2 AA at 4.5:1 or better; the lowest is 4.9:1, for white on the teal cover tint.

| Token | Hex | Use | Contrast |
| --- | --- | --- | --- |
| `bg` | #F4F6F8 | Page background | — |
| `surface` | #FFFFFF | Cards, rows, search field | — |
| `ink` | #101828 | Primary text | 16.4:1 on `bg` |
| `ink-2` | #344054 | Secondary text | 9.7:1 on `bg` |
| `muted` | #475467 | Meta text (author, year) | 7.1:1 on `bg` |
| `icon-muted` | #667085 | Chevrons and icons only, never text | 5.0:1 on `surface` |
| `line` | #E4E7EC | Row dividers, card borders | Decorative |
| `line-strong` | #D0D5DD | Pill and secondary-button borders | Decorative |
| `accent` | #1D4ED8 | Links, search field border, scan button, active tab | 6.2:1 on `bg`; white on it 6.7:1 |
| `accent-hover` | #1E3A8A | Link hover and pressed | 10.4:1 on `surface` |
| `accent-tint` | #EEF2FF | Selected row, active rail item, pressed filter chip | — |
| `focus-ring` | #C7D2FE | 4 px outer ring around the focused field | Paired with the 2 px `accent` border |
| `owned` | #0E7A55 | Owned banner and pill, with white text | White on it 5.3:1 |
| `missing` | #B54708 | Not-found banner border and icon | 5.4:1 on `surface` |
| `missing-ink` | #93370D | Not-found heading and status text | 7.5:1 on `surface` |
| `missing-tint` | #FEF0E6 | Not-found icon disc, partial-data note | — |
| `warn-ink` | #7A2E0E | Partial-data note text | 8.5:1 on `missing-tint` |
| `dot-ok`, `dot-warn` | #12B76A, #DC6803 | Status dots, always next to text | Decorative |

**Cover placeholder tints** (white text on each, at least 4.9:1): #3E5C76, #6A4C93, #2E7D6B, #7A4E2D, #5B5F97, #2F6F8F.

**Type:** Figtree from Google Fonts, weights 400, 500, 600 and 700, with `system-ui` as fallback. Self-host the font files, because the CSP is `default-src 'self'` (VN-06).

| Role | Size / weight | Line height |
| --- | --- | --- |
| Empty-screen headline | 34 / 700, tracking −0.02em | 1.1 |
| Detail title, tablet and up | 34 / 700 | 1.1 |
| Page title | 28 / 700, tracking −0.01em | 1.15 |
| Detail title, phone | 24 / 700 | 1.2 |
| Answer heading | 18 / 700 | 1.25 |
| Row title, search input | 17 / 600 (input 400) | 1.2 |
| Body | 16 / 400 | 1.5 |
| Meta | 14 / 400 | 1.4 |
| Pill, section label | 13 / 500–700 | 1.3 |
| Tab label | 12 / 600 active, 500 inactive | 1.2 |

**Spacing:** a 4 px base, using 4, 8, 12, 16, 20, 24, 32 and 48. Page padding is 16 px on phone, 20 px in tablet panes and 48 px in the desktop main area. Gaps between stacked blocks are 16 px; list rows have 12 px vertical padding.

**Radius:** 3–4 px small covers · 6–8 px large covers · 12 px buttons and tiles · 16 px cards and banners · 20 px bottom-sheet top · full for pills, the search field and round buttons.

**Elevation:** search field `0 4px 16px rgba(16,24,40,.08)`; scan button `0 4px 16px rgba(29,78,216,.25)`; large cover `0 8px 24px rgba(16,24,40,.16)`. Nothing else casts a shadow.

```css
:root {
  --bg: #F4F6F8; --surface: #FFFFFF;
  --ink: #101828; --ink-2: #344054; --muted: #475467; --icon-muted: #667085;
  --line: #E4E7EC; --line-strong: #D0D5DD;
  --accent: #1D4ED8; --accent-hover: #1E3A8A; --accent-tint: #EEF2FF; --focus-ring: #C7D2FE;
  --owned: #0E7A55;
  --missing: #B54708; --missing-ink: #93370D; --missing-tint: #FEF0E6; --warn-ink: #7A2E0E;
  --dot-ok: #12B76A; --dot-warn: #DC6803;
  --font: Figtree, system-ui, sans-serif;
  --r-sm: 4px; --r-btn: 12px; --r-card: 16px; --r-full: 999px;
  --tap: 44px;
}
```

## Components

Ten components cover every screen. Build them as reusable UI units under `ui/`, each taking plain data and no knowledge of the merge.

| Component | Anatomy | Rules |
| --- | --- | --- |
| `AnswerBanner` | 40 px icon disc, 18/700 heading, 14 px sub-line; 16 px padding, 16 px radius | **Owned:** `owned` fill, white text, white disc with a green tick. **Missing:** `surface` fill, 2 px `missing` border, `missing-tint` disc with a dash, `missing-ink` heading. It is the `aria-live="polite"` region; its text is the announcement. Always sits directly above the results. |
| `PartialNote` | Warning-triangle icon and text, 12 px padding, 10 px radius, `missing-tint` fill, `warn-ink` text | Appears only inside a missing `AnswerBanner`, never as a toast or alone (spec design direction). Shown whenever any source failed. |
| `SearchDock` | Pill field 54 px tall, 2 px `accent` border; round 54 px scan button beside it | Phone: fixed above the tab bar, on the Search tab only. Tablet and desktop: pinned to the bottom of the results pane. Has a clear button (40 px) once text is entered. Focused: adds the 4 px `focus-ring`. |
| `ResultRow` | 44 × 66 cover, 17/600 title, 14 px `muted` "author · year", chevron | Whole row is one link to the work. Rows sit in a single `surface` card with 1 px `line` dividers. Selected (tablet split view): `accent-tint` fill and `aria-current="true"`. |
| `CoverPlaceholder` | Tinted block, title 700 weight and author 500 weight in white | Shown when `cover_url` is absent or fails to load. Tint = palette index `hash(work.id) mod 6`, so a book keeps its colour across visits. Title text scales with the block: 8 px at 44 px wide, 17 px at 136 px. |
| `StatusPill` | 32 px pill, 8 px dot, 13/500 text | "2 collections" with `dot-ok`; "1 of 2 loaded" with `dot-warn`. Links to About. |
| `OwnedPill` | `owned` fill, tick, "On the shelf" | Detail pages only. |
| `SeriesRow` | 32 px number badge, 17 px title, 14 px status line with icon | **Owned:** filled `owned` badge, 600 title, green "year · On the shelf" with a tick. **Missing:** white badge with a 2 px dashed `missing` border, 500 title in `ink-2`, `missing-ink` "year · Not on the shelf" with a dash. Owned and missing differ in fill, icon and words, not colour alone. |
| `SeriesBar` | One segment per known number, 8 px tall (10 px on tablet), 4 px gaps | Owned segments filled `owned`; missing segments 2 px `missing` outline. On a detail page the current book's segment has a 2 px `ink` ring. Decorative (`aria-hidden`); the summary text beside it carries the count. |
| `TabBar` / `Rail` | Phone: 3 tabs, 84 px tall incl. safe area. Tablet and up: 88 px left rail with 72 × 64 items | Search, Browse, About. Active item in `accent` with `aria-current="page"`; the rail adds an `accent-tint` fill. |

Buttons: primary is `accent` fill with white 16–17/600 text; secondary is `surface` with a 1.5 px `line-strong` border. Both are 48–52 px tall with a 12 px radius.

## Layout and breakpoints

The layout has two shapes: one column with a bottom dock below 900 px, and a left rail with panes from 900 px up. Search stays in the bottom half of the screen at every size, so it is reachable with a thumb on a phone or tablet.

| Width | Navigation | Search | Detail | Browse |
| --- | --- | --- | --- | --- |
| Under 600 px (phones) | Bottom tab bar | `SearchDock` fixed above the tab bar | Its own route, back link at the top | Compact rows grouped by letter |
| 600–899 px (small tablets, iPad portrait) | Bottom tab bar | Same as phone, content capped at 640 px and centred | Same as phone, capped at 640 px | Cover grid, 4 columns |
| 900 px and up (iPad landscape, desktop) | 88 px left rail | Results pane 420 px wide, dock pinned to its bottom | Right-hand pane beside the results, so no navigation away | Cover grid, 5–7 columns (`minmax(130px, 1fr)`) with filter chips |

- Routes stay as the spec defines them (`#/work/<id>` and so on). In the two-pane layout, opening `#/work/<id>` from a result fills the right pane and keeps the results list in place. Opening the same URL cold shows the detail in the right pane with an empty results pane.
- Respect `env(safe-area-inset-bottom)` under the tab bar and the dock; the 84 px tab-bar height on the canvas already includes a 24 px inset.
- When the on-screen keyboard opens on a phone, the dock rides above it and the tab bar hides. Use the `visualViewport` resize event to measure the keyboard, because iOS Safari doesn't resize the layout viewport.
- Large text: the layout must survive 200% text zoom. Rows grow in height, and nothing in a row is truncated except titles over three lines.

## Series view

The series view shows as much as the data allows and never claims more. The artefacts list only owned books, so the viewer can name a missing book only if an instance also publishes the series' full list of books. Without that list it can show gaps by number, and without numbers it can only list what is owned.

| Level | Data needed | What the screen shows | Canvas |
| --- | --- | --- | --- |
| Full | A published list of every book in the series, each with number, title and year | Every number with its title; owned and missing rows; "4 of 7 on the shelf"; `SeriesBar` across all numbers; on tablet, a "Not on the shelf yet" panel listing the missing books as gift ideas | `B-Series` with `data` = full; `B-Series-iPad` |
| Numbered | `series` and `series_index` on owned works only | Owned rows by number; gaps below the highest owned number shown as "No. 3 · Title not in the catalogue"; summary "4 on the shelf · number 3 is missing"; a note that later books may exist | `B-Series` with `data` = numbered |
| Unnumbered | `series` name only | Owned books in publication-year order; no bar, no badges, no missing rows; a note that missing books can't be shown | `B-Series` with `data` = unnumbered |

**Rules**

- Pick the level per series, not per site. One series can be full while another is only unnumbered.
- Show the series card on a detail page (`B-Detail-Cover`) only when the work has a series. At the numbered level the card says "Book 5 of The Murderbot Diaries" and omits "of 7".
- Merge series across sources by series match key, then take the union of owned numbers. If two sources give one work different numbers, use the latest `built_at` (the spec's conflict rule) and log the conflict for the debug view.
- Fractional numbers such as 2.5 (novellas between books) sort in place and never count as a gap.
- A missing row is not a link: there is no work page for a book that isn't owned.

**Schema dependency.** The current public schema has `series` on a work but no list of a series' books. The full level needs a new optional top-level `series` array in the artefact. Each entry would carry `id`, `name`, `match_key` and `entries[]` (`index`, `title`, `year`). Until the management app publishes it, the viewer runs at the numbered level for any series with indices. This needs a decision in the management-app spec (see Open questions).

## Behaviour, microcopy and accessibility

The answer banner must update within one keystroke and must never say "not in the collection" without warning if any source failed.

**Search behaviour**

- On load the field is focused, but on phones the keyboard is not forced open: iOS won't open it without a tap.
- Results update on every keystroke (VN-02) after the first character. There is no submit button; Enter blurs the field to close the keyboard.
- **Owned** shows when there is at least one result. Sub-line: "1 book matches “…”" or "N books match “…”". With exactly one result, the row is still shown; don't jump to the detail page.
- **Not found** shows when the query has three or more characters and no results. Below that length, show nothing, which avoids a red flash while typing.
- Fuzzy (typo-tolerant) matches count as owned, but the sub-line says "Closest match for “…”" so a near miss doesn't read as a certain yes.
- A scanned or typed ISBN is an exact lookup: the result is owned or missing, never fuzzy. The scan result says "Matched by ISBN".

**Scan flow (VW-07)**

1. Tapping the scan button opens the permission screen. Its "Allow camera" button triggers `getUserMedia`; the browser's own prompt follows.
2. Scanning: rear camera, viewfinder guide, a hint announced in a live region. Decode with `BarcodeDetector` (EAN-13) or the lazily loaded ZXing fallback.
3. On a decode, vibrate once where supported and show the result sheet over the frozen frame. "Scan another" resumes the camera; "See the book" opens the work.
4. If the camera is refused or absent, return to search with the field focused and the hint "Type the ISBN from the back of the book".

**Microcopy**

| Where | Text |
| --- | --- |
| Empty screen | Is it already on the shelf? · Type a title, author, series or ISBN below, or scan the barcode on the back of the book. |
| Owned | Already on the shelf |
| Not found | Not in the collection yet · Nothing matches “…” |
| Not-found tips | Try just the author’s surname · fewer words from the title · scanning the barcode on the back |
| Partial data | One collection didn’t load, so this may be incomplete. Try again before buying. |
| Status pill | 2 collections · 1 of 2 loaded |
| Series | 4 of 7 on the shelf · Not on the shelf · Title not in the catalogue |
| About, stale source | Updated 2 Nov 2026 · over 30 days ago · Out of date |

The main UI never says instance, artefact, source or merge (spec design direction). Collections are named "Collection 1" and "Collection 2" on About, not by place (spec decision: no collection shown).

**Accessibility (VN-04)**

- The `AnswerBanner` is the live region; announce only the heading and count, at most once per 500 ms of typing.
- Every icon-only control has an `aria-label` ("Scan a barcode", "Clear search", "Close scanner"). Covers and placeholders are `aria-hidden`; the row text names the book.
- Owned and missing always pair colour with an icon (tick or dash) and words.
- Focus is visible on every control: the 4 px `focus-ring` on the field, and a 2 px `accent` outline offset by 2 px elsewhere.
- Touch targets are at least 44 × 44 px; the clear button's 40 px circle sits in a 44 px hit area.
- The sort control is a radio group; filter chips are toggle buttons with `aria-pressed`.
- With `prefers-reduced-motion`, drop the sheet slide-in and the vibration.

## Open questions

- [ ] Should the management app publish full series lists (the `series` array above), and where would the unowned titles come from: Wikidata, Open Library, or entered by hand?
- [ ] Site name: the mockups use "Our bookshelf" as a placeholder.
- [ ] Should a fuzzy-only match say "Closest match" (as proposed above) or be treated as a plain owned answer?
- [ ] Is the dark theme (VW-12) wanted in v1? If so, it needs its own token set, and the answer colours must be re-checked for contrast on a dark ground.
