/** Series (VW-08): full, numbered or unnumbered, picked per series. */
import { href } from '../lib/router';
import { useApp } from '../state';
import { SeriesBar } from '../ui/SeriesBar';
import { SeriesRow } from '../ui/SeriesRow';
import { BackLink } from './Detail';

export function Series({ seriesKey, from }: { seriesKey: string; from: string | null }) {
  const { load, wide } = useApp();
  const fromWork = from ? load?.catalogue.byId.get(from) : undefined;
  const back = fromWork ? (
    <BackLink to={href.work(fromWork.id)} label={fromWork.title} />
  ) : (
    <BackLink to={href.browse()} label="Browse" />
  );
  if (!load) return <>{back}<p class="checking" role="status">Checking the shelf…</p></>;
  const s = load.catalogue.series.get(seriesKey);
  if (!s) {
    return (
      <>
        {back}
        <div class="screen">
          <h1 class="page-title" tabIndex={-1}>Series not found</h1>
          <p class="body-2">No book on the shelf belongs to this series any more.</p>
        </div>
      </>
    );
  }
  const missing = s.rows.filter((r) => !r.owned && !r.unknownTitle);
  const numbered = s.level !== 'unnumbered';

  return (
    <>
      {back}
      <div class={`screen series-layout series-screen ${wide ? '' : 'cap'}`}>
        <div class="series-top">
          <div class="series-head">
            <div class="section-label">Series</div>
            <h1 class="page-title" tabIndex={-1}>{s.name}</h1>
            {s.authors.length > 0 && (
              <div class="detail-authors">
                {s.authors.map((a, i) => (
                  <>
                    {i > 0 && ', '}
                    <a href={href.author(a.key)}>{a.name}</a>
                  </>
                ))}
              </div>
            )}
          </div>
          <div class="series-summary">
            <div class="series-summary-text">{s.summary}</div>
            {s.hasBar && <SeriesBar rows={s.rows} />}
          </div>
        </div>
        <div class="series-body">
          <ol class="card list" aria-label={`Books in ${s.name}`}>
            {s.rows.map((r, i) => (
              <SeriesRow key={i} row={r} showBadge={numbered} />
            ))}
          </ol>
          {s.level === 'full' && missing.length > 0 && (
            <aside class="gift-panel" aria-labelledby="gift-title">
              <h2 id="gift-title">Not on the shelf yet</h2>
              <ul>
                {missing.map((r) => (
                  <li key={r.n}>
                    <span>
                      {r.n !== null && <span class="num">No. {r.n} · </span>}
                      {r.title}
                    </span>
                    {r.year && <span class="yr">{r.year}</span>}
                  </li>
                ))}
              </ul>
            </aside>
          )}
        </div>
        {s.note && <p class="series-note">{s.note}</p>}
      </div>
    </>
  );
}
