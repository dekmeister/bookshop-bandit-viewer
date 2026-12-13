/**
 * Site settings, fixed at build time. Override with environment variables:
 *   VITE_SITE_NAME="Our bookshelf" VITE_SITE_PURPOSE="..." npm run build
 */
export const SITE_NAME: string = import.meta.env.VITE_SITE_NAME || 'Our bookshelf';

/** First sentence of About. The second ("It combines …") is generated. */
export const SITE_PURPOSE: string =
  import.meta.env.VITE_SITE_PURPOSE ||
  'This site lists the books in our home library, so you can check before buying one as a gift.';
