/** Browse (VW-04) with sort and filters (VW-09); also the author page (VW-11). */
import { useMemo, useRef, useState } from 'preact/hooks';
import type { Work } from '../data/catalogue';
import { groupLetter } from '../data/text';
import { useMedia } from '../lib/hooks';
import { plural } from '../lib/format';
import { href } from '../lib/router';
import { useApp } from '../state';
import { Cover } from '../ui/Cover';
import { FilterIcon } from '../ui/icons';
import { metaLine } from '../ui/ResultRow';

export type Sort = 'author' | 'title' | 'year';

// Kept for the session, so coming back from a book keeps the view.
const memory: { sort: Sort; formats: string[]; genres: string[] } = { sort: 'author', formats: [], genres: [] };

const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });

export function sortWorks(works: Work[], sort: Sort): Work[] {
  const byTitle = (a: Work, b: Work) => collator.compare(a.titleKey, b.titleKey);
  const list = [...works];
  if (sort === 'title') list.sort(byTitle);
  else if (sort === 'year') list.sort((a, b) => (a.year ?? 99999) - (b.year ?? 99999) || byTitle(a, b));
  else list.sort((a, b) => collator.compare(a.authorKey, b.authorKey) || (a.year ?? 0) - (b.year ?? 0) || byTitle(a, b));
  return list;
}

function groupOf(w: Work, sort: Sort): string {
  if (sort === 'year') return w.year ? `${Math.floor(w.year / 10) * 10}s` : 'Year unknown';
  return groupLetter(sort === 'title' ? w.titleKey : w.authorKey);
}

export function BookList({ works, sort }: { works: Work[]; sort: Sort | null }) {
  if (!sort) {
    return (
      <ul class="card list">
        {works.map((w) => <CompactRow key={w.id} work={w} />)}
      </ul>
    );
  }
  const groups: [string, Work[]][] = [];
  for (const w of works) {
    const g = groupOf(w, sort);
    if (groups.length && groups[groups.length - 1][0] === g) groups[groups.length - 1][1].push(w);
    else groups.push([g, [w]]);
  }
  return (
    <div>
      {groups.map(([label, ws]) => (
        <section key={label} aria-label={label}>
          <h2 class="group-label">{label}</h2>
          <ul class="card list">
            {ws.map((w) => <CompactRow key={w.id} work={w} />)}
          </ul>
        </section>
      ))}
    </div>
  );
}

function CompactRow({ work }: { work: Work }) {
  return (
    <li>
      <a class="compact-row" href={href.work(work.id)}>
        <Cover work={work} size="mini" />
        <span class="row-text">
          <span class="row-title clamp-3">{work.title}</span>
          <span class="meta">{metaLine(work)}</span>
        </span>
      </a>
    </li>
  );
}

export function BookGrid({ works }: { works: Work[] }) {
  return (
    <ul class="grid">
      {works.map((w) => (
        <li key={w.id}>
          <a class="tile" href={href.work(w.id)}>
            <Cover work={w} size="tile" />
            <span class="tile-text">
              <span class="tile-title clamp-3">{w.title}</span>
              <span class="meta">{w.authorLine}</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function SortControl({ value, onChange }: { value: Sort; onChange: (s: Sort) => void }) {
  const opts: [Sort, string][] = [['author', 'Author'], ['title', 'Title'], ['year', 'Year']];
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (delta: number) => {
    const i = (opts.findIndex(([v]) => v === value) + delta + opts.length) % opts.length;
    onChange(opts[i][0]);
    refs.current[i]?.focus();
  };
  return (
    <div class="segmented" role="radiogroup" aria-label="Sort by">
      {opts.map(([v, label], i) => (
        <button
          key={v}
          ref={(el) => { refs.current[i] = el; }}
          type="button"
          role="radio"
          aria-checked={value === v}
          tabIndex={value === v ? 0 : -1}
          onClick={() => onChange(v)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); move(1); }
            if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Chip({ label, pressed, onClick }: { label: string; pressed: boolean; onClick: () => void }) {
  return (
    <button type="button" class="chip" aria-pressed={pressed} onClick={onClick}>
      {label}
    </button>
  );
}

export function Browse() {
  const { load, wide } = useApp();
  const grid = useMedia('(min-width: 600px)');
  const [sort, setSortState] = useState<Sort>(memory.sort);
  const [formats, setFormats] = useState<string[]>(memory.formats);
  const [genres, setGenres] = useState<string[]>(memory.genres);
  const [open, setOpen] = useState(false);
  const setSort = (s: Sort) => setSortState((memory.sort = s));
  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const cat = load?.catalogue;
  const works = useMemo(() => {
    if (!cat) return [];
    const filtered = cat.works.filter(
      (w) =>
        (!formats.length || w.formats.some((f) => formats.includes(f))) &&
        (!genres.length || w.genres.some((g) => genres.includes(g))),
    );
    return sortWorks(filtered, sort);
  }, [cat, formats, genres, sort]);

  const active = formats.length + genres.length;
  const chips = cat && (
    <div class="chips" role="group" aria-label="Filter">
      <Chip label="All formats" pressed={!formats.length} onClick={() => setFormats((memory.formats = []))} />
      {cat.formats.map((f) => (
        <Chip key={f} label={f} pressed={formats.includes(f)} onClick={() => setFormats((memory.formats = toggle(formats, f)))} />
      ))}
      {cat.genres.map((g) => (
        <Chip key={g} label={g} pressed={genres.includes(g)} onClick={() => setGenres((memory.genres = toggle(genres, g)))} />
      ))}
    </div>
  );

  return (
    <div class="screen">
      <div class="browse-head">
        <div class="title-count">
          <h1 class="page-title" tabIndex={-1}>Browse</h1>
          {wide && cat && <span class="count">{plural(works.length, 'book', 'books')}</span>}
        </div>
        {wide ? <SortControl value={sort} onChange={setSort} /> : cat && <span class="count">{plural(works.length, 'book', 'books')}</span>}
      </div>
      {!wide && (
        <div class="controls">
          <SortControl value={sort} onChange={setSort} />
          <button type="button" class="filter-btn" aria-expanded={open} aria-controls="filters" onClick={() => setOpen(!open)}>
            <FilterIcon size={18} />
            Filter{active ? ` · ${active}` : ''}
          </button>
        </div>
      )}
      {wide ? chips : open && <div id="filters" class="card filter-panel">{chips}</div>}
      {!cat ? (
        <p class="checking" role="status">Checking the shelf…</p>
      ) : works.length === 0 ? (
        <p class="empty-filter">No books match these filters.</p>
      ) : grid ? (
        <BookGrid works={works} />
      ) : (
        <BookList works={works} sort={sort} />
      )}
    </div>
  );
}

export function AuthorPage({ authorKey }: { authorKey: string }) {
  const { load } = useApp();
  const grid = useMedia('(min-width: 600px)');
  const cat = load?.catalogue;
  const author = cat?.authors.get(authorKey);
  const works = author ? sortWorks(author.workIds.map((id) => cat!.byId.get(id)!), 'year') : [];
  return (
    <div class="screen">
      <div class="series-head">
        <div class="section-label">Author</div>
        <h1 class="page-title" tabIndex={-1}>{author?.name ?? (cat ? 'Author not found' : 'Author')}</h1>
        {author && <span class="count">{plural(works.length, 'book', 'books')} on the shelf</span>}
      </div>
      {!cat ? (
        <p class="checking" role="status">Checking the shelf…</p>
      ) : !author ? (
        <p class="body-2">No book by this author is on the shelf any more.</p>
      ) : grid ? (
        <BookGrid works={works} />
      ) : (
        <BookList works={works} sort={null} />
      )}
    </div>
  );
}
