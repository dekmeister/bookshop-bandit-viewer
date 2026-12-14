# Design language

The viewer answers one question: *is this book already on the shelf?* Every
screen serves that answer. Values (colours, sizes, radii, shadows) live in
`src/styles/tokens.css` and the components in `src/ui/`; this page covers the
ideas behind them.

## Principles

- **Answer first.** The answer banner sits directly above the results and says
  yes or no in words. It changes as you type, so you never have to submit.
- **Never claim more than the data shows.** If any collection failed to load, a
  "no" always carries a warning. A typo-tolerant match says "Closest match". A
  series shows missing books only when it actually knows about them.
- **Within thumb reach.** Search sits in the bottom half of the screen at every
  size: docked above the tab bar on phones, and pinned to the bottom of the
  results pane on wider screens.
- **Quiet by default.** The background is a cool neutral and there is one blue
  accent for actions. Green and orange are kept for the answer, and only covers
  bring in other colour.

## Colour

Colours are named by role, never used by hex value.

| Role | Tokens | Meaning |
| --- | --- | --- |
| Ground | `bg`, `surface`, `line`, `line-strong` | Page, cards and rows, dividers |
| Text | `ink`, `ink-2`, `muted` | Primary, secondary, meta (author, year). `icon-muted` is for icons only, never text |
| Action | `accent`, `accent-hover`, `accent-tint`, `focus-ring` | Links, the search field, the scan button, the active tab, selected rows |
| Owned | `owned` | Yes: banner, pill, series badges. White text on it |
| Missing | `missing`, `missing-ink`, `missing-tint`, `warn-ink` | No, maybe, gaps, and the partial-data note |
| Status | `dot-ok`, `dot-warn` | Status dots, always next to text |

Every text pairing meets WCAG 2.2 AA (4.5:1). Covers without an image get a
generated placeholder: one of six tints, chosen from a hash of the work id so a
book keeps its colour, with the title and author in white.

## Type, shape and depth

- **Type:** Figtree (self-hosted) in four weights, with system-ui as the
  fallback. Headlines are bold with slightly tight letter-spacing. Body text is
  16 px, and meta text 14 px in `muted`.
- **Spacing:** on a 4 px grid. 16 px is the usual gap and the page padding on
  phones.
- **Shape:** the bigger the thing, the rounder it is: small radius on covers,
  12 px on buttons, 16 px on cards and banners, fully round for pills, the
  search field and round buttons.
- **Depth:** only three things cast a shadow: the search field, the scan
  button and the large cover. Everything else is flat, separated by 1 px lines.

## Components

There are eleven building blocks: `AnswerBanner`, `PartialNote`, `SearchDock`,
`ResultRow`, `Cover` / `CoverPlaceholder`, `StatusPill`, `OwnedPill`,
`SeriesRow`, `SeriesBar`, `IsbnSuggestions` and `Nav` (tab bar or rail). Each
takes plain data and knows nothing about merging. A few rules hold across them:

- A result row is one link to the book. Rows share a single card, with dividers
  between them.
- The partial-data note appears only inside a banner that isn't "owned", never
  as a toast or on its own.
- Owned and missing always differ in fill, icon (tick or dash) **and** words,
  never in colour alone.
- For an ISBN that isn't on the shelf, the banner follows the lookup: owned
  (another edition is here), maybe (tinted, question mark), missing, or unsure
  (dashed, warning triangle: still checking, not recognised, or couldn't
  check). Only a shared Open Library work turns it green. The suggestions below
  name the book Open Library has for the ISBN before listing anything.
- A missing series row is not a link, because a book that isn't owned has no
  page.

## Layout

There are two shapes, with the switch at 900 px:

- **Under 900 px:** one column, a bottom tab bar (Search, Browse, About) and the
  search dock above it. From 600 px, content is capped at 640 px and Browse
  shows a cover grid. When the on-screen keyboard opens, the dock rides above
  it and the tab bar hides.
- **900 px and up:** a left rail, with search results and the book detail in
  side-by-side panes, so opening a book doesn't take you away from the results.

Layouts respect safe-area insets and survive 200% text zoom: rows grow taller
rather than truncate.

## Series

A series shows as much as the data allows, and the level is chosen per series:

- **Full:** a published list of the whole series. Every number with its title,
  owned or not, and "4 of 7 on the shelf".
- **Numbered:** only the owned books' numbers. Gaps below the highest owned
  number read "Title not in the catalogue", and there is a note that later
  books may exist.
- **Unnumbered:** owned books by year, with no gaps, badges or bar.

## Voice

Plain, short and domestic. The interface talks about *books*, *the shelf* and
*collections*. It never uses the words instance, artefact, source or merge.
Collections are "Collection 1", "Collection 2", never named by place.

| Where | Text |
| --- | --- |
| Empty screen | Is it already on the shelf? |
| Owned | Already on the shelf · N books match “…” / Closest match for “…” / Matched by ISBN |
| Not found | Not in the collection yet · Nothing matches “…” |
| No match, under three characters | No search results yet · Keep typing to check the shelf for “…” |
| ISBN, other edition | On the shelf in another edition · You may already have this |
| ISBN, no answer | Checking other editions… · ISBN not recognised · Couldn’t check this ISBN |
| Under an ISBN answer | This ISBN is *title* by author. · On the shelf · Is it this one? · Similar titles on the shelf · No similar titles found. |
| Partial data | One collection didn’t load, so this may be incomplete. Try again before buying. |
| Series | 4 of 7 on the shelf · Not on the shelf · Title not in the catalogue |

"Not found" waits until the query has three or more characters, so no red
appears mid-word. Until then, a query with no match gets a plain message with no
banner, so the screen is never blank.

## Accessibility

- Answers are announced through a live region: the banner's heading and count,
  or the "no search results yet" message, at most once every 500 ms of typing.
- Icon-only controls have labels. Covers are hidden from screen readers, since
  the row text already names the book.
- Focus is always visible: a 4 px ring on the search field and a 2 px accent
  outline elsewhere.
- Touch targets are at least 44 × 44 px.
- Sort is a radio group, and filter chips are toggle buttons.
- With reduced motion, the bottom sheet doesn't slide in and nothing vibrates.
