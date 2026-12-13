/**
 * Shapes of the bookshop-bandit public artefact (schema 1.x, `catalogue.json`) and of
 * the merged result. The artefact contract is
 * bookshop-bandit/schema/public/public.schema.json; unknown fields are ignored.
 */

export type Tags = Record<string, string[]>;

export interface InstanceBlock {
  id: string;
  slug: string;
  display_name?: string;
  built_at: string;
  schema_version: string;
  generator_version: string;
  normaliser_version: string;
}

export interface RawPerson {
  id: string;
  name?: string;
  sort_name?: string;
  ol_author_key?: string | null;
  wikidata_qid?: string | null;
  role: 'author' | 'editor' | 'translator' | 'illustrator';
  position: number;
  match_key?: string;
}

export interface RawPublisher {
  id: string;
  name?: string;
  wikidata_qid?: string | null;
  role: 'publisher' | 'imprint';
  match_key?: string;
}

export interface RawEdition {
  id: string;
  isbn13?: string | null;
  isbn10?: string | null;
  year?: number | null;
  format?: string | null;
  pages?: number | null;
  language?: string | null;
  cover_url?: string | null;
  copy_count?: number;
  sites?: string[];
  tags?: Tags;
  publishers: RawPublisher[];
}

export interface RawSeriesRef {
  id: string;
  name?: string;
  ol_series_key?: string | null;
}

export interface RawWork {
  id: string;
  title?: string;
  subtitle?: string | null;
  first_published_year?: number | null;
  language?: string | null;
  ol_work_key?: string | null;
  wikidata_qid?: string | null;
  series?: RawSeriesRef | null;
  series_index?: string | null;
  tags?: Tags;
  authors: RawPerson[];
  editions: RawEdition[];
  match_keys: { isbn13: string[]; title_author?: string; manual?: string };
}

/**
 * Proposed optional top-level `series` array (design handover, "Schema
 * dependency"). Not in schema 1.0; when present it lets the series view run at
 * the "full" level.
 */
export interface PublishedSeries {
  id: string;
  name: string;
  match_key: string;
  ol_series_key?: string | null;
  entries: { index: string | number; title: string; year?: number | null }[];
}

export interface Artefact {
  schema_version: string;
  instance: InstanceBlock;
  counts: { works: number; editions: number };
  works: RawWork[];
  series?: PublishedSeries[];
}

export interface MergedPerson {
  name: string | null;
  sort_name: string | null;
  ol_author_key: string | null;
  wikidata_qid: string | null;
  role: string | null;
  position: number | null;
  match_key: string | null;
}

export interface MergedPublisher {
  name: string | null;
  wikidata_qid: string | null;
  role: string | null;
  match_key: string | null;
}

export interface MergedEdition extends Omit<RawEdition, 'copy_count' | 'sites' | 'publishers'> {
  publishers: MergedPublisher[];
  holdings: Record<string, number>;
}

export type MatchKind = 'single' | 'ol_work_key' | 'isbn13' | 'manual' | 'fuzzy';

export interface MergedWork {
  match: MatchKind;
  title?: string;
  subtitle?: string;
  first_published_year?: number;
  language?: string;
  ol_work_key?: string;
  wikidata_qid?: string;
  series_index?: string;
  series: RawSeriesRef | null;
  authors: MergedPerson[];
  editions: MergedEdition[];
  holdings: Record<string, number>;
  sources: string[];
  source_ids: string[];
  /** Viewer extra (not in the reference output): union of work tags. */
  tags?: Tags;
}

export type Conflict =
  | { type: 'isbn_vs_ol_work_key'; ol_work_keys: string[]; resolution: string }
  | {
      type: 'field';
      field: string;
      title: string | undefined;
      values: Record<string, unknown>;
      winner: string;
    };

export interface MergeReport {
  rejected: { slug: string | undefined; id: string | undefined; reason: string }[];
  skipped: { slug: string | undefined; schema_version: string | undefined; reason: string }[];
  stale: { slug: string; built_at: string }[];
  conflicts: Conflict[];
}

export interface MergeResult {
  sources: { id: string; slug: string; built_at: string }[];
  works: MergedWork[];
  report: MergeReport;
}
