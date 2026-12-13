/** StatusPill: "2 collections" (all loaded) or "1 of 2 loaded". Links to About. */
import { href } from '../lib/router';
import { numberWord } from '../lib/format';

export function StatusPill({ loaded, total, loading }: { loaded: number; total: number; loading: boolean }) {
  let dot = '';
  let label: string;
  if (loading) label = 'Loading…';
  else if (total > 0 && loaded === total) {
    dot = 'ok';
    label = total === 1 ? '1 collection' : `${total} collections`;
  } else {
    dot = 'warn';
    label = total ? `${loaded} of ${total} loaded` : 'Not loaded';
  }
  const aria = loading
    ? 'Loading the collections. About this site'
    : `${label}${dot === 'warn' ? `: ${numberWord(total - loaded)} didn’t load` : ''}. About this site`;
  return (
    <a class="status-pill" href={href.about()} aria-label={aria}>
      <span class={`dot ${dot}`} aria-hidden="true" />
      {label}
    </a>
  );
}
