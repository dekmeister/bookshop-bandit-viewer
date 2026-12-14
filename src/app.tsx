/**
 * Layout: one column with a bottom tab bar under 900 px; from 900 px a left
 * rail with panes. Search and detail share a two-pane view at 900 px and up,
 * so opening a result fills the right pane and keeps the results in place.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { loadAll, type LoadResult } from './data/load';
import { loadSite, type SiteSettings } from './data/site';
import { useKeyboardInset, useMedia } from './lib/hooks';
import { href, replaceQuiet, useRoute, type Route } from './lib/router';
import { AppContext, type AppState } from './state';
import { SITE_NAME, SITE_PURPOSE } from './config';
import { About } from './screens/About';
import { AuthorPage, Browse } from './screens/Browse';
import { Debug } from './screens/Debug';
import { Detail, DetailEmpty } from './screens/Detail';
import { Scan } from './screens/Scan';
import { SearchPane } from './screens/SearchPane';
import { Series } from './screens/Series';
import { Nav, type Tab } from './ui/Nav';

function tabFor(r: Route): Tab {
  if (r.name === 'search' || r.name === 'work' || r.name === 'series') return 'search';
  if (r.name === 'browse' || r.name === 'author') return 'browse';
  if (r.name === 'about' || r.name === 'debug') return 'about';
  return null;
}

function titleFor(r: Route, load: LoadResult | null): string {
  const cat = load?.catalogue;
  switch (r.name) {
    case 'work':
      return cat?.byId.get(r.id)?.title ?? 'Book';
    case 'series':
      return cat?.series.get(r.key)?.name ?? 'Series';
    case 'author':
      return cat?.authors.get(r.key)?.name ?? 'Author';
    case 'browse':
      return 'Browse';
    case 'about':
      return 'About';
    case 'scan':
      return 'Scan a barcode';
    case 'debug':
      return 'Technical details';
    default:
      return '';
  }
}

export function App() {
  const route = useRoute();
  const wide = useMedia('(min-width: 900px)');
  const [load, setLoad] = useState<LoadResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [site, setSite] = useState<SiteSettings | null>(null);
  const [query, setQueryState] = useState(route.name === 'search' ? route.q : '');
  const [scanHint, setScanHint] = useState(false);
  const first = useRef(true);
  const mainRef = useRef<HTMLElement>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setLoad(await loadAll());
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => void reload(), [reload]);
  // Apart from the collections, so the name doesn't wait for them.
  useEffect(() => void loadSite({ name: SITE_NAME, purpose: SITE_PURPOSE }).then(setSite), []);

  const setQuery = useCallback((q: string) => {
    setQueryState(q);
    if (q) setScanHint(false);
  }, []);

  // A link such as #/?q=… sets the query; a bare #/ keeps the current one.
  useEffect(() => {
    if (route.name === 'search' && route.q) setQueryState(route.q);
  }, [route]);

  // Keep the address shareable while typing, without adding history entries.
  useEffect(() => {
    if (route.name === 'search') replaceQuiet(href.search(query));
  }, [query, route.name]);

  useKeyboardInset(!wide && route.name === 'search');

  // Title, scroll and focus on navigation.
  const routeKey = JSON.stringify(route);
  useEffect(() => {
    // Until the name is known, the tab keeps the one built into index.html.
    if (!site) return;
    const t = titleFor(route, load);
    document.title = t ? `${t} · ${site.name}` : site.name;
  }, [routeKey, load, site]);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!(wide && route.name === 'search')) {
      window.scrollTo(0, 0);
      mainRef.current?.scrollTo?.(0, 0);
      document.querySelector('.pane-detail')?.scrollTo(0, 0);
    }
    if (route.name === 'search' && scanHint) {
      document.querySelector<HTMLInputElement>('.field input')?.focus();
      return;
    }
    const target =
      (wide && route.name === 'work' && document.querySelector<HTMLElement>('.pane-detail [tabindex="-1"]')) ||
      document.querySelector<HTMLElement>('main h1[tabindex="-1"], .scan h1[tabindex="-1"]');
    // In the two-pane view, keep focus in the field while browsing results by keyboard.
    if (target && !(wide && route.name === 'search')) target.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey]);

  const state: AppState = useMemo(
    () => ({ site, load, loading, reload, query, setQuery, scanHint, setScanHint, wide }),
    [site, load, loading, reload, query, setQuery, scanHint, wide],
  );

  const autoFocus = route.name === 'search' && (first.current || scanHint);

  let content;
  if (route.name === 'scan') {
    return (
      <AppContext.Provider value={state}>
        <Scan />
      </AppContext.Provider>
    );
  } else if (route.name === 'search' || route.name === 'work') {
    const id = route.name === 'work' ? route.id : undefined;
    if (wide) {
      content = (
        <div class="split">
          <SearchPane selectedId={id} autoFocus={autoFocus} />
          <section class="pane-detail" aria-label="Book details">
            {id ? <Detail id={id} pane /> : <DetailEmpty />}
          </section>
        </div>
      );
    } else {
      content = id ? <Detail id={id} pane={false} /> : <SearchPane autoFocus={autoFocus} />;
    }
  } else if (route.name === 'series') {
    content = <Series seriesKey={route.key} from={route.from} />;
  } else if (route.name === 'author') {
    content = <AuthorPage authorKey={route.key} />;
  } else if (route.name === 'browse') {
    content = <Browse />;
  } else if (route.name === 'about') {
    content = <About />;
  } else if (route.name === 'debug') {
    content = <Debug />;
  } else {
    content = (
      <div class="screen">
        <h1 class="page-title" tabIndex={-1}>Page not found</h1>
        <a href={href.search()}>Go to search</a>
      </div>
    );
  }

  const split = wide && (route.name === 'search' || route.name === 'work');
  return (
    <AppContext.Provider value={state}>
      <div class={`app${wide ? ' wide' : ''}`}>
        {wide && <Nav active={tabFor(route)} />}
        <main ref={mainRef} class="main" style={split ? { overflow: 'hidden' } : undefined}>
          {content}
        </main>
        {!wide && <Nav active={tabFor(route)} />}
      </div>
    </AppContext.Provider>
  );
}
