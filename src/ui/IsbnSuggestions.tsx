/**
 * The answer for an ISBN that isn't on the shelf (VW-14). `useIsbnVerdict`
 * looks the ISBN up and words the AnswerBanner; IsbnSuggestions goes below it,
 * naming the book Open Library has and listing what on the shelf resembles it.
 */
import { useEffect, useState } from 'preact/hooks';
import type { Catalogue } from '../data/catalogue';
import { knownLookup, lookupIsbn, type Lookup } from '../data/lookup';
import { isbnVerdict, type IsbnVerdict } from '../data/similar';
import { href } from '../lib/router';
import { ResultRow } from './ResultRow';

// Waits out typing: the first ten digits of an ISBN-13 can pass as an ISBN-10.
const DELAY_MS = 500;

/** Null when there is no ISBN to look up. */
export function useIsbnVerdict(
  catalogue: Catalogue | null,
  isbn: string | null,
): (IsbnVerdict & { retry: () => void }) | null {
  const [state, setState] = useState<{ isbn: string; answer: Lookup } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!isbn || knownLookup(isbn)) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void lookupIsbn(isbn).then((answer) => !cancelled && setState({ isbn, answer }));
    }, DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isbn, attempt]);
  if (!catalogue || !isbn) return null;
  const answer = knownLookup(isbn) ?? (state?.isbn === isbn ? state.answer : null);
  return {
    ...isbnVerdict(catalogue, isbn, answer),
    retry: () => {
      setState(null);
      setAttempt((n) => n + 1);
    },
  };
}

const LIST_HEADINGS: Partial<Record<IsbnVerdict['state'], string>> = {
  edition: 'On the shelf',
  likely: 'Is it this one?',
  missing: 'Similar titles on the shelf',
};

export function IsbnSuggestions(props: {
  verdict: IsbnVerdict;
  chevron?: boolean;
  selectedId?: string;
  /** Adds a "Search for this title" link, run when it is followed. */
  onSearch?: (title: string) => void;
}) {
  const { verdict, chevron = true, selectedId, onSearch } = props;
  const { book, listed, state } = verdict;
  if (!book) return null;

  return (
    <div class="suggestions">
      <p class="suggestions-note">
        This ISBN is <cite>{book.title}</cite>
        {book.authors.length > 0 && ` by ${book.authors.slice(0, 2).join(' and ')}`}.
      </p>
      {listed.length > 0 ? (
        <>
          <h2 class="section-label">{LIST_HEADINGS[state]}</h2>
          <ul class="card list">
            {listed.map((w) => (
              <ResultRow key={w.id} work={w} selected={w.id === selectedId} chevron={chevron} />
            ))}
          </ul>
        </>
      ) : (
        <p class="suggestions-note">No similar titles found.</p>
      )}
      {onSearch && (
        <a class="browse-link" href={href.search(book.title)} onClick={() => onSearch(book.title)}>
          Search for this title
        </a>
      )}
    </div>
  );
}
