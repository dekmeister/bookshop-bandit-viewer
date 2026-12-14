/**
 * What to say about an ISBN that no book on the shelf has, once Open Library
 * has (or hasn't) said what it is (VW-02, VW-14).
 */
import type { Catalogue, Work } from './catalogue';
import type { IsbnBook, Lookup } from './lookup';
import { editDistance, fold, titleSortKey, tokens } from './text';

export interface Similar {
  /** The same Open Library work: this book in another edition. */
  editions: Work[];
  /** Same title and author, so probably another edition. */
  likely: Work[];
  /** Only a resembling title. */
  titles: Work[];
}

const MAX_TITLES = 5;
const STOPWORDS = new Set(['a', 'an', 'and', 'at', 'for', 'from', 'in', 'of', 'on', 'the', 'to', 'with']);

/** A title split into its main part (leading article dropped) and any subtitle. */
function titleParts(title: string, subtitle: string | null = null): { main: string; sub: string } {
  const [main, ...rest] = title.split(/[:(]/);
  return { main: titleSortKey(main), sub: fold(subtitle || rest.join(' ')) };
}

/** Same main title, and no disagreement between subtitles. */
function sameTitle(a: { main: string; sub: string }, b: { main: string; sub: string }): boolean {
  return !!a.main && a.main === b.main && (!a.sub || !b.sub || a.sub === b.sub);
}

const words = (title: string) => [...new Set(tokens(title).filter((t) => !STOPWORDS.has(t)))];

const sameWord = (a: string, b: string) => a === b || (a.length >= 5 && b.length >= 5 && editDistance(a, b, 1) <= 1);

/** Share of title words in common (Dice coefficient, 0 to 1). */
function overlap(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const shared = a.filter((x) => b.some((y) => sameWord(x, y))).length;
  return (2 * shared) / (a.length + b.length);
}

/** True when a surname of the looked-up book is among the work's author names. */
function sharesAuthor(w: Work, authors: string[]): boolean {
  return authors.some((name) => {
    const surname = tokens(name).pop();
    return !!surname && w.search.author.includes(surname);
  });
}

export function findSimilar(cat: Catalogue, book: IsbnBook): Similar {
  const wanted = titleParts(book.title);
  const wantedWords = words(wanted.main);
  const editions: Work[] = [];
  const likely: Work[] = [];
  const scored: [Work, number][] = [];
  for (const w of cat.works) {
    if (book.workKey && w.olWorkKey === book.workKey) {
      editions.push(w);
      continue;
    }
    const byAuthor = sharesAuthor(w, book.authors);
    const have = titleParts(w.title, w.subtitle);
    if (byAuthor && sameTitle(wanted, have)) {
      likely.push(w);
      continue;
    }
    const score = overlap(wantedWords, words(have.main));
    // A shared author lowers the bar: "Earthsea" titles by the same writer.
    if (score >= 0.5 || (byAuthor && score >= 0.33)) scored.push([w, score + (byAuthor ? 1 : 0)]);
  }
  scored.sort((a, b) => b[1] - a[1] || a[0].titleKey.localeCompare(b[0].titleKey));
  return { editions, likely, titles: scored.slice(0, MAX_TITLES).map(([w]) => w) };
}

export interface IsbnVerdict {
  /**
   * owned: another edition is on the shelf. maybe: one probably is.
   * missing: it isn't. unsure: the other editions couldn't be checked, or
   * aren't checked yet.
   */
  tone: 'owned' | 'maybe' | 'missing' | 'unsure';
  state: 'checking' | 'edition' | 'likely' | 'missing' | 'unknown' | 'failed';
  heading: string;
  sub: string;
  /** What Open Library calls the ISBN, when it knows. */
  book: IsbnBook | null;
  /** Books to list under the answer, best kind first. */
  listed: Work[];
}

/** The banner and list for an ISBN that isn't on the shelf. `lookup` is null until it answers. */
export function isbnVerdict(cat: Catalogue, isbn: string, lookup: Lookup | null): IsbnVerdict {
  const none = { book: null, listed: [] };
  if (!lookup) {
    return { ...none, tone: 'unsure', state: 'checking', heading: 'Checking other editions…', sub: `No book with ISBN ${isbn}` };
  }
  if (lookup.kind === 'unknown') {
    return {
      ...none,
      tone: 'unsure',
      state: 'unknown',
      heading: 'ISBN not recognised',
      sub: `Nothing found for ISBN ${isbn}. Search by title to check.`,
    };
  }
  if (lookup.kind === 'failed') {
    return {
      ...none,
      tone: 'unsure',
      state: 'failed',
      heading: 'Couldn’t check this ISBN',
      sub: `No book with ISBN ${isbn}, but other editions couldn’t be checked`,
    };
  }
  const { book } = lookup;
  const s = findSimilar(cat, book);
  if (s.editions.length) {
    return {
      tone: 'owned',
      state: 'edition',
      heading: 'On the shelf in another edition',
      sub: 'The book is here, but not with this ISBN',
      book,
      listed: s.editions,
    };
  }
  if (s.likely.length) {
    return {
      tone: 'maybe',
      state: 'likely',
      heading: 'You may already have this',
      sub: 'Same title and author, different ISBN. Check before buying.',
      book,
      listed: s.likely,
    };
  }
  return { tone: 'missing', state: 'missing', heading: 'Not in the collection yet', sub: `No book with ISBN ${isbn}`, book, listed: s.titles };
}
