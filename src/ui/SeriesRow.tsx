/**
 * SeriesRow: owned rows link to the work; missing rows are not links (there is
 * no page for a book that isn't owned). Owned and missing differ in fill,
 * icon and words.
 */
import type { SeriesRowData } from '../data/series';
import { href } from '../lib/router';
import { DashIcon, TickIcon } from './icons';

export function SeriesRow({ row, showBadge }: { row: SeriesRowData; showBadge: boolean }) {
  const status = `${row.year ? `${row.year} · ` : ''}${row.owned ? 'On the shelf' : 'Not on the shelf'}`;
  const label = `${row.n !== null ? `Number ${row.n}: ` : ''}${row.title}. ${status}`;
  const body = (
    <>
      {showBadge &&
        (row.n !== null ? (
          <span class={`badge ${row.owned ? 'own' : 'gap'}${row.n.length > 2 ? ' frac' : ''}`} aria-hidden="true">
            {row.n}
          </span>
        ) : (
          <span class="badge" aria-hidden="true" />
        ))}
      <span class="row-text" aria-hidden="true">
        <span class="series-row-title">{row.title}</span>
        <span class="series-status">
          {row.owned ? <TickIcon size={14} width={3} /> : <DashIcon size={14} width={3} />}
          {status}
        </span>
      </span>
      <span class="sr-only">{label}</span>
    </>
  );
  return (
    <li>
      {row.owned && row.workId ? (
        <a class="series-row own" href={href.work(row.workId)}>
          {body}
        </a>
      ) : (
        <div class={`series-row ${row.owned ? 'own' : 'gap'}`}>{body}</div>
      )}
    </li>
  );
}
