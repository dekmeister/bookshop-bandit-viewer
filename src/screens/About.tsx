/** About and status (VW-05). Collections are "Collection 1", "Collection 2": never named by place. */
import type { SourceStatus } from '../data/load';
import { STALE_DAYS } from '../data/merge';
import { numberWord, shortDate } from '../lib/format';
import { href } from '../lib/router';
import { useApp } from '../state';
import { COVERS, ISBN_LOOKUP } from '../config';

const REPO_VIEWER = 'https://github.com/dekmeister/bookshop-bandit-viewer';
const OPEN_LIBRARY = 'https://openlibrary.org';
const REPO_BANDIT = 'https://github.com/dekmeister/bookshop-bandit';

function describe(s: SourceStatus): { detail: string; state: string; warn: boolean } {
  if (s.state === 'loaded') {
    const updated = s.builtAt ? `Updated ${shortDate(s.builtAt)}` : 'Loaded';
    return s.stale
      ? { detail: `${updated} · over ${STALE_DAYS} days ago`, state: 'Out of date', warn: true }
      : { detail: updated, state: 'Loaded', warn: false };
  }
  if (s.state === 'failed') return { detail: 'Couldn’t be loaded just now', state: 'Didn’t load', warn: true };
  return { detail: 'Couldn’t be read by this site', state: 'Didn’t load', warn: true };
}

export function About() {
  const { site, load, loading, reload } = useApp();
  const sources = load?.sources ?? [];
  const n = sources.length;
  const anyFailed = !!load && (!!load.listError || sources.some((s) => s.state !== 'loaded'));
  const combines = n === 1 ? 'It shows one collection' : `It combines ${numberWord(n)} collections`;

  return (
    <div class="screen cap">
      <header class="topbar">
        <h1 class="page-title" tabIndex={-1}>About</h1>
      </header>
      {site && (
        <p class="about-intro">
          {site.purpose}
          {load && !load.listError ? ` ${combines} and is read-only.` : ' It is read-only.'}
        </p>
      )}
      <section class="about-section" aria-labelledby="collections-title">
        <h2 class="h2" id="collections-title">Collections</h2>
        {loading && !load ? (
          <p class="checking" role="status">Loading…</p>
        ) : load?.listError ? (
          <div class="partial-note">The list of collections couldn’t be loaded, so nothing can be checked right now.</div>
        ) : (
          <ul class="card list">
            {sources.map((s) => {
              const d = describe(s);
              return (
                <li key={s.n} class={`source-row${d.warn ? ' warn' : ''}`}>
                  <span class={`dot ${d.warn ? 'warn' : 'ok'}`} aria-hidden="true" />
                  <span class="row-text">
                    <span class="source-name">Collection {s.n}</span>
                    <span class="meta">{d.detail}</span>
                  </span>
                  <span class="source-state">{d.state}</span>
                </li>
              );
            })}
          </ul>
        )}
        {anyFailed && (
          <button type="button" class="btn secondary small" onClick={reload} disabled={loading}>
            {loading ? 'Trying again…' : 'Try again'}
          </button>
        )}
        <p class="footnote">
          A collection not updated for {STALE_DAYS} days is marked out of date but still searched. If one can’t load,
          “not in the collection” answers say they may be incomplete.
        </p>
      </section>
      <section class="about-section" aria-labelledby="privacy-title">
        <h2 class="h2" id="privacy-title">Privacy</h2>
        <p class="body-2">
          No cookies, accounts or tracking.
          {COVERS === 'off' && !ISBN_LOOKUP && ' Nothing loads from other sites.'}
          {(COVERS !== 'off' || ISBN_LOOKUP) && (
            <>
              {COVERS !== 'off' ? ' Covers come from ' : ' Book details come from '}
              <a href={OPEN_LIBRARY} rel="noopener">Open Library</a>, which then sees your IP address.
              {ISBN_LOOKUP && ' If you search or scan an ISBN that isn’t on the shelf, the ISBN is sent there to find its title.'}
            </>
          )}
        </p>
      </section>
      <section class="about-section" aria-labelledby="code-title">
        <h2 class="h2" id="code-title">Code</h2>
        <p class="body-2">
          Both parts are open on GitHub: this site is{' '}
          <a href={REPO_VIEWER} rel="noopener">bookshop-bandit-viewer</a>, and the collections are kept with{' '}
          <a href={REPO_BANDIT} rel="noopener">bookshop-bandit</a>.
        </p>
      </section>
      <a class="tech-link" href={href.debug()}>
        Technical details
      </a>
    </div>
  );
}
