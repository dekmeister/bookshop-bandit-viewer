/** Search (VW-01, VW-02): answer banner, results, docked field. */
import { useMemo } from 'preact/hooks';
import { isPartial, loadedCount } from '../data/load';
import { answerText, search } from '../data/search';
import { href } from '../lib/router';
import { useApp } from '../state';
import { SITE_NAME } from '../config';
import { AnswerBanner, LiveAnswer } from '../ui/AnswerBanner';
import { PartialNote, partialText } from '../ui/PartialNote';
import { ResultRow } from '../ui/ResultRow';
import { SearchDock } from '../ui/SearchDock';
import { StatusPill } from '../ui/StatusPill';

export function SearchPane({ selectedId, autoFocus }: { selectedId?: string; autoFocus?: boolean }) {
  const { load, loading, query, setQuery, wide, scanHint } = useApp();
  const answer = useMemo(() => (load ? search(load.catalogue, query) : null), [load, query]);
  const text = answer ? answerText(answer) : null;
  const total = load?.sources.length ?? 0;
  const loaded = load ? loadedCount(load.sources) : 0;
  const partial = load ? isPartial(load) : false;
  const empty = !query.trim();

  return (
    <div class={wide ? 'results-pane' : 'search-wrap'}>
      <div class="search-screen" id="main">
        <header class="topbar">
          {empty && !wide ? <span class="site-name">{SITE_NAME}</span> : <h1 class="page-title" tabIndex={-1}>Search</h1>}
          <StatusPill loaded={loaded} total={total} loading={loading} />
        </header>

        {empty && (
          <div class="search-empty">
            {wide ? <h2 class="headline">Is it already on the shelf?</h2> : <h1 class="headline" tabIndex={-1}>Is it already on the shelf?</h1>}
            <p class="lede">Type a title, author, series or ISBN below, or scan the barcode on the back of the book.</p>
            {scanHint && <p class="hint-note">Type the ISBN from the back of the book</p>}
            <a class="browse-link" href={href.browse()}>
              Or browse every book
            </a>
          </div>
        )}

        {!empty && !load && <p class="checking" role="status">Checking the shelf…</p>}

        {answer?.kind === 'owned' && text && (
          <>
            <AnswerBanner tone="owned" heading={text.heading} sub={text.sub} />
            <ul class="card list" aria-label="Matching books">
              {answer.results.map((w) => (
                <ResultRow key={w.id} work={w} selected={w.id === selectedId} chevron={!wide} />
              ))}
            </ul>
          </>
        )}

        {!empty && !load && <p class="checking" role="status">Checking the shelf…</p>}

        {answer?.kind === 'short' && text && (
          <div class="no-results">
            <p class="no-results-heading">{text.heading}</p>
            <p>{text.sub}</p>
          </div>
        )}

        {answer?.kind === 'missing' && text && (
          <>
            <AnswerBanner tone="missing" heading={text.heading} sub={text.sub}>
              {partial && <PartialNote text={partialText(total - loaded, total)} />}
            </AnswerBanner>
            <div class="tips">
              <div class="section-label">Try</div>
              <ul>
                <li>Just the author’s surname</li>
                <li>Fewer words from the title</li>
                <li>Scanning the barcode on the back</li>
              </ul>
            </div>
          </>
        )}
        <LiveAnswer
          text={
            text
              ? `${text.heading}. ${text.sub}.${answer?.kind === 'missing' && partial ? ' ' + partialText(total - loaded, total) : ''}`
              : ''
          }
        />
      </div>
      <SearchDock
        value={query}
        onInput={setQuery}
        autoFocus={autoFocus}
        placeholder={scanHint ? 'Type the ISBN' : undefined}
      />
    </div>
  );
}
