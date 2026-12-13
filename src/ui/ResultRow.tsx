/** ResultRow: the whole row is one link to the work. */
import type { Work } from '../data/catalogue';
import { href } from '../lib/router';
import { Cover } from './Cover';
import { ChevronRight } from './icons';

export function metaLine(w: Work): string {
  return [w.authorLine, w.year].filter(Boolean).join(' · ');
}

export function ResultRow({ work, selected, chevron = true }: { work: Work; selected?: boolean; chevron?: boolean }) {
  return (
    <li>
      <a class="result-row" href={href.work(work.id)} aria-current={selected ? 'true' : undefined}>
        <Cover work={work} size="row" />
        <div class="row-text">
          <div class="row-title clamp-3">{work.title}</div>
          <div class="meta">{metaLine(work)}</div>
        </div>
        {chevron && <ChevronRight size={18} class="chev" />}
      </a>
    </li>
  );
}
