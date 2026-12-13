/**
 * Debug view (VW-13): load status per source and the merge report (stale,
 * skipped, rejected, field conflicts). Not linked from the main navigation;
 * this is the one place the words "source" and "merge" appear.
 */
import { useApp } from '../state';
import { shortDate } from '../lib/format';

export function Debug() {
  const { load } = useApp();
  if (!load) return <div class="screen"><p class="checking" role="status">Loading…</p></div>;
  const { report } = load.catalogue.merge;
  const fuzzy = load.catalogue.works.filter((w) => w.match === 'fuzzy');
  return (
    <div class="screen debug">
      <h1 class="page-title" tabIndex={-1}>Technical details</h1>
      <p class="meta">
        Loaded {shortDate(load.loadedAt)} · {load.catalogue.works.length} merged works · viewer {__APP_VERSION__}
      </p>
      {load.listError && <p class="partial-note">instances.json: {load.listError}</p>}
      <h2 class="h2">Sources</h2>
      <div style={{ overflowX: 'auto' }}>
        <table>
          <thead>
            <tr><th>#</th><th>Slug</th><th>State</th><th>Built</th><th>Works</th><th>Note</th></tr>
          </thead>
          <tbody>
            {load.sources.map((s) => (
              <tr key={s.n}>
                <td>{s.n}</td>
                <td><a href={s.url}>{s.slug}</a></td>
                <td>{s.state}{s.stale ? ' (stale)' : ''}</td>
                <td>{s.builtAt ?? '—'}</td>
                <td>{s.works ?? '—'}</td>
                <td>{s.reason ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2 class="h2">Conflicts ({report.conflicts.length})</h2>
      <pre>{JSON.stringify(report.conflicts, null, 2)}</pre>
      <h2 class="h2">Fuzzy matches ({fuzzy.length})</h2>
      <pre>{fuzzy.map((w) => `${w.title} — ${w.sourceIds.join(', ')}`).join('\n') || 'none'}</pre>
      <h2 class="h2">Skipped / rejected / stale</h2>
      <pre>{JSON.stringify({ skipped: report.skipped, rejected: report.rejected, stale: report.stale }, null, 2)}</pre>
    </div>
  );
}
