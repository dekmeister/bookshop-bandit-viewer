import { coverMode, type CoverMode } from './lib/covers';
import { lookupEnabled } from './lib/flags';

/**
 * Site settings, fixed at build time. Override with environment variables:
 *   VITE_SITE_NAME="Our bookshelf" VITE_SITE_PURPOSE="..." npm run build
 * The name and purpose are only defaults: a `site.json` in the site folder
 * replaces them (src/data/site.ts).
 */
export const SITE_NAME: string = import.meta.env.VITE_SITE_NAME || 'Our bookshelf';

/** First sentence of About. The second ("It combines …") is generated. */
export const SITE_PURPOSE: string =
  import.meta.env.VITE_SITE_PURPOSE ||
  'This site lists the books in our home library, so you can check before buying one as a gift.';

/** Cover images: on, small (less bandwidth) or off (none requested). Set with VITE_COVERS. */
export const COVERS: CoverMode = coverMode(import.meta.env.VITE_COVERS);

/** Ask Open Library about an ISBN that isn't on the shelf. VITE_ISBN_LOOKUP=off turns it off. */
export const ISBN_LOOKUP: boolean = lookupEnabled(import.meta.env.VITE_ISBN_LOOKUP);
