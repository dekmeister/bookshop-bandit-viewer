/** SeriesBar: one segment per known number. Decorative; the summary text carries the count. */
import type { SeriesRowData } from '../data/series';

export function SeriesBar({ rows, currentId }: { rows: SeriesRowData[]; currentId?: string }) {
  const segs = rows.filter((r) => r.n !== null);
  if (!segs.length) return null;
  return (
    <div class="series-bar" aria-hidden="true">
      {segs.map((r, i) => (
        <span key={i} class={`${r.owned ? 'own' : 'gap'}${currentId && r.workId === currentId ? ' current' : ''}`} />
      ))}
    </div>
  );
}
