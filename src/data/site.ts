/**
 * The site owner's settings: an optional `site.json` next to `instances.json`,
 * read at load so that a prebuilt release can be named without building it.
 *   {"name": "...", "purpose": "..."}
 * Anything missing or unusable falls back to the build-time setting.
 */
export interface SiteSettings {
  name: string;
  /** First sentence of About. */
  purpose: string;
}

const TIMEOUT_MS = 5_000;

export function parseSiteSettings(x: unknown, defaults: SiteSettings): SiteSettings {
  const o = (x && typeof x === 'object' ? x : {}) as Partial<Record<keyof SiteSettings, unknown>>;
  const text = (v: unknown, fallback: string) => (typeof v === 'string' && v.trim()) || fallback;
  return { name: text(o.name, defaults.name), purpose: text(o.purpose, defaults.purpose) };
}

/** Never rejects: without a readable `site.json` the defaults apply. */
export async function loadSite(
  defaults: SiteSettings,
  opts: { base?: string; fetchImpl?: typeof fetch } = {},
): Promise<SiteSettings> {
  const fetchImpl = opts.fetchImpl ?? fetch.bind(globalThis);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const url = new URL('site.json', opts.base ?? document.baseURI).href;
    const res = await fetchImpl(url, { cache: 'no-cache', signal: ctrl.signal });
    return res.ok ? parseSiteSettings(await res.json(), defaults) : defaults;
  } catch {
    return defaults;
  } finally {
    clearTimeout(timer);
  }
}
