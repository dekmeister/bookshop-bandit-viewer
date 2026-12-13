/** Book detail (VW-03), with the series card (VW-08) when the work has a series. */
import type { Catalogue, Work } from '../data/catalogue';
import { seriesCard } from '../data/series';
import { href } from '../lib/router';
import { useApp } from '../state';
import { Cover } from '../ui/Cover';
import { ChevronLeft, ChevronRight } from '../ui/icons';
import { OwnedPill } from '../ui/OwnedPill';
import { SeriesBar } from '../ui/SeriesBar';

export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <div class="backbar">
      <a class="back" href={to}>
        <ChevronLeft size={22} />
        {label}
      </a>
    </div>
  );
}

export function AuthorLinks({ work }: { work: Pick<Work, 'authors'> }) {
  return (
    <>
      {work.authors.map((a, i) => (
        <>
          {i > 0 && (i === work.authors.length - 1 ? ' and ' : ', ')}
          <a href={href.author(a.key)}>{a.name}</a>
        </>
      ))}
    </>
  );
}

function editionLine(e: Work['editions'][number]): string {
  return [e.format, e.publisher, e.year].filter(Boolean).join(' · ') || 'Details not recorded';
}

function moreByAuthor(cat: Catalogue, work: Work): Work[] {
  const first = work.authors[0];
  if (!first) return [];
  const ids = cat.authors.get(first.key)?.workIds ?? [];
  return ids
    .filter((id) => id !== work.id)
    .map((id) => cat.byId.get(id)!)
    .sort((a, b) => (a.year ?? 0) - (b.year ?? 0))
    .slice(0, 6);
}

export function Detail({ id, pane }: { id: string; pane: boolean }) {
  const { load, query } = useApp();
  const back = pane ? null : <BackLink to={href.search(query)} label={query.trim() ? 'Results' : 'Search'} />;
  if (!load) {
    return (
      <>
        {back}
        <p class="checking" role="status">Checking the shelf…</p>
      </>
    );
  }
  const cat = load.catalogue;
  const work = cat.byId.get(id);
  if (!work) {
    return (
      <>
        {back}
        <div class="screen">
          <h1 class="page-title" tabIndex={-1}>Book not found</h1>
          <p class="body-2">This link points to a book that isn’t in the catalogue any more. Try searching for it.</p>
        </div>
      </>
    );
  }
  const series = work.series ? cat.series.get(work.series.key) : undefined;
  const card = series ? seriesCard(series, work) : null;
  const more = moreByAuthor(cat, work);
  const H = pane ? 'h2' : 'h1';

  return (
    <>
      {back}
      <article class="detail" aria-labelledby="work-title">
        <div class="detail-head">
          <Cover work={work} size={pane ? 'xl' : 'large'} />
          <div class="detail-head-text">
            <H class="detail-title" id="work-title" tabIndex={-1}>
              {work.title}
            </H>
            {work.subtitle && <p class="detail-subtitle">{work.subtitle}</p>}
            {work.authors.length > 0 && (
              <div class="detail-authors">
                <AuthorLinks work={work} />
              </div>
            )}
            <OwnedPill />
          </div>
        </div>

        {series && card && (
          <a class="card series-card" href={href.series(series.key, work.id)}>
            <div class="series-card-body">
              <div class="series-card-title">{card.heading}</div>
              {series.hasBar && <SeriesBar rows={series.rows} currentId={work.id} />}
              <div class="meta">{card.sub}</div>
            </div>
            <ChevronRight size={18} class="chev" />
          </a>
        )}

        <dl class="card facts">
          {work.year && (
            <>
              <dt>First published</dt>
              <dd>{work.year}</dd>
            </>
          )}
          <dt>{work.editions.length > 1 ? 'Editions' : 'Edition'}</dt>
          <dd>
            {work.editions.map((e) => (
              <div key={e.id}>{editionLine(e)}</div>
            ))}
          </dd>
          {work.isbn13s.length > 0 && (
            <>
              <dt>ISBN</dt>
              <dd>
                {work.isbn13s.map((i) => (
                  <div key={i}>{i}</div>
                ))}
              </dd>
            </>
          )}
          {work.genres.length > 0 && (
            <>
              <dt>Genre</dt>
              <dd>{work.genres.join(', ')}</dd>
            </>
          )}
        </dl>

        {more.length > 0 && (
          <section class="more" aria-labelledby="more-title">
            <h2 class="h2" id="more-title">
              More by {work.authors[0].name} on the shelf
            </h2>
            <div class="more-grid">
              {more.map((w) => (
                <a key={w.id} class="more-tile" href={href.work(w.id)}>
                  <Cover work={w} size={pane ? 'mini-lg' : 'mini'} />
                  <span class="tile-title">{w.title}</span>
                </a>
              ))}
            </div>
          </section>
        )}
      </article>
    </>
  );
}

export function DetailEmpty() {
  const { load } = useApp();
  return (
    <div class="detail-empty">
      <p>{load && load.catalogue.works.length ? 'Pick a book to see its details.' : ''}</p>
    </div>
  );
}
