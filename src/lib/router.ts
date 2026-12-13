/**
 * Hash routes (static hosting, no server rewrites):
 *   #/            search (optionally #/?q=le%20guin)
 *   #/work/<id>   book detail; any source record id resolves
 *   #/series/<key>[?from=<work id>]
 *   #/author/<key>
 *   #/browse   #/about   #/scan   #/debug
 */
import { useEffect, useState } from 'preact/hooks';

export type Route =
  | { name: 'search'; q: string }
  | { name: 'work'; id: string }
  | { name: 'series'; key: string; from: string | null }
  | { name: 'author'; key: string }
  | { name: 'browse' }
  | { name: 'about' }
  | { name: 'scan' }
  | { name: 'debug' }
  | { name: 'unknown' };

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#/, '') || '/';
  const [path, qs = ''] = raw.split('?');
  const params = new URLSearchParams(qs);
  const parts = path.split('/').filter(Boolean).map((p) => decodeURIComponent(p));
  switch (parts[0]) {
    case undefined:
      return { name: 'search', q: params.get('q') ?? '' };
    case 'work':
      return parts[1] ? { name: 'work', id: parts[1] } : { name: 'unknown' };
    case 'series':
      return parts[1] ? { name: 'series', key: parts[1], from: params.get('from') } : { name: 'unknown' };
    case 'author':
      return parts[1] ? { name: 'author', key: parts[1] } : { name: 'unknown' };
    case 'browse':
    case 'about':
    case 'scan':
    case 'debug':
      return { name: parts[0] };
    default:
      return { name: 'unknown' };
  }
}

const enc = encodeURIComponent;
export const href = {
  search: (q = '') => (q ? `#/?q=${enc(q)}` : '#/'),
  work: (id: string) => `#/work/${enc(id)}`,
  series: (key: string, from?: string) => `#/series/${enc(key)}${from ? `?from=${enc(from)}` : ''}`,
  author: (key: string) => `#/author/${enc(key)}`,
  browse: () => '#/browse',
  about: () => '#/about',
  scan: () => '#/scan',
  debug: () => '#/debug',
};

export function navigate(to: string, opts: { replace?: boolean } = {}): void {
  if (opts.replace) {
    history.replaceState(history.state, '', to);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    location.hash = to.replace(/^#/, '');
  }
}

/** Replace the URL without emitting a route change (e.g. keeping ?q= current). */
export function replaceQuiet(to: string): void {
  if (location.hash !== to) history.replaceState(history.state, '', to);
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(location.hash));
  useEffect(() => {
    const on = () => setRoute(parseHash(location.hash));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
