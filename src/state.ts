import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { LoadResult } from './data/load';

export interface AppState {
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
