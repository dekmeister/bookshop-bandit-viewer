/**
 * Cover requests, kept light on the hosts that serve them (VN-05, VN-11).
 *
 * - VITE_COVERS=off builds a site that requests no covers at all.
 * - Open Library covers are asked for at a size that suits the block they
 *   fill (smaller still with VITE_COVERS=small), and as a 404 rather than a
 *   1×1 image when the cover is unknown.
 * - A cover that failed once this visit is not asked for again.
 */

/**
 * on: covers sharp on high-density screens. small: Open Library's suggested
 * sizes, for less bandwidth. off: placeholders only, nothing requested.
 */
export type CoverMode = 'on' | 'small' | 'off';

/** The mode from VITE_COVERS. Unset or unrecognised means on. */
export function coverMode(value: string | undefined): CoverMode {
  const v = (value ?? '').trim().toLowerCase();
  if (/^(off|false|0|no)$/.test(v)) return 'off';
  if (v === 'small') return 'small';
  return 'on';
}

/** Open Library sizes: S ≈ 45 px wide, M ≈ 180 px, L ≈ 500 px. */
export type CoverPixels = 'S' | 'M' | 'L';

/** Where a cover is shown: in a list or grid, or large on a book's page. */
export type CoverPlace = 'list' | 'page';

/** The Open Library size to ask for. Small follows Open Library's own advice: S for thumbnails, M for a book's page. */
export function coverPixels(mode: CoverMode, place: CoverPlace): CoverPixels {
  if (mode === 'small') return place === 'page' ? 'M' : 'S';
  return place === 'page' ? 'L' : 'M';
}

const OL_HOST = 'covers.openlibrary.org';

/**
 * The URL to request for a cover shown at `want`. Open Library cover URLs get
 * that size and `default=false`; other URLs pass through unchanged.
 */
export function coverSrc(url: string, want: CoverPixels, base?: string): string {
  let u: URL;
  try {
    u = new URL(url, base);
  } catch {
    return url;
  }
  if (u.hostname !== OL_HOST) return url;
  u.pathname = u.pathname.replace(/-[SML](\.jpg)$/i, `-${want}$1`);
  if (!u.searchParams.has('default')) u.searchParams.set('default', 'false');
  return u.href;
}

/** Covers that failed to load this visit, so they are not requested again. */
const failed = new Set<string>();

export const coverFailed = (src: string): boolean => failed.has(src);
export const markCoverFailed = (src: string): void => {
  failed.add(src);
};
