import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { LoadResult } from './data/load';
import type { SiteSettings } from './data/site';

export interface AppState {
  /** Name and purpose; null until `site.json` has been read. */
  site: SiteSettings | null;
  load: LoadResult | null;
  loading: boolean;
  reload: () => void;
  query: string;
  setQuery: (q: string) => void;
  /** Set after the camera was refused: search shows "Type the ISBN…". */
  scanHint: boolean;
  setScanHint: (v: boolean) => void;
  wide: boolean;
}

export const AppContext = createContext<AppState>(null as unknown as AppState);
export const useApp = () => useContext(AppContext);
