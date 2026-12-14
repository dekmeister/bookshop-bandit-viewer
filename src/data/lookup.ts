/**
 * Asks Open Library what an ISBN is, when no book on the shelf has it (VW-14).
 * One request per ISBN per visit; the only thing sent is the ISBN.
 */
export interface IsbnBook {
  /** Open Library work id, e.g. "OL59800W": shared by every edition. */
  workKey: string | null;
  title: string;
  authors: string[];
}

export type Lookup =
  | { kind: 'found'; book: IsbnBook }
  /** Open Library doesn't know the ISBN. */
  | { kind: 'unknown' }
  /** The request failed; asking again may work. */
  | { kind: 'failed' };

export const LOOKUP_ORIGIN = 'https://openlibrary.org';
const TIMEOUT_MS = 10_000;

const answers = new Map<string, Lookup>();

/** An answer already given this visit, without asking again. */
export const knownLookup = (isbn: string): Lookup | null => answers.get(isbn) ?? null;

/** Read a search.json response. Returns null if it isn't one. */
export function parseLookup(data: unknown): Lookup | null {
  const docs = (data as { docs?: unknown } | null)?.docs;
  if (!Array.isArray(docs)) return null;
  const doc = docs[0] as { key?: unknown; title?: unknown; author_name?: unknown } | undefined;
  if (!doc || typeof doc.title !== 'string' || !doc.title) return { kind: 'unknown' };
  return {
    kind: 'found',
    book: {
      workKey: typeof doc.key === 'string' ? doc.key.replace(/^\/works\//, '') : null,
      title: doc.title,
      authors: Array.isArray(doc.author_name) ? doc.author_name.filter((a): a is string => typeof a === 'string') : [],
    },
  };
}

export async function lookupIsbn(isbn: string, fetchImpl: typeof fetch = fetch.bind(globalThis)): Promise<Lookup> {
  const known = answers.get(isbn);
  if (known) return known;
  const url = `${LOOKUP_ORIGIN}/search.json?isbn=${encodeURIComponent(isbn)}&fields=key,title,author_name`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, { signal: ctrl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!res.ok) return { kind: 'failed' };
    const answer = parseLookup(await res.json());
    if (!answer) return { kind: 'failed' };
    answers.set(isbn, answer);
    return answer;
  } catch {
    return { kind: 'failed' };
  } finally {
    clearTimeout(timer);
  }
}
