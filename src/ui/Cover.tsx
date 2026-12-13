/**
 * Cover image, or CoverPlaceholder when `cover_url` is absent or fails to load.
 * Placeholder tint = hash(work.id) mod 6, so a book keeps its colour across
 * visits. Title text scales with the block (container query units). Always
 * aria-hidden: the row text names the book.
 */
import { useState } from 'preact/hooks';
import { TINTS, type Work } from '../data/catalogue';

export type CoverSize = 'row' | 'mini' | 'mini-lg' | 'large' | 'xl' | 'tile';

/** Open Library serves a 1×1 image for unknown covers unless asked for a 404. */
function coverSrc(url: string): string {
  try {
    const u = new URL(url, location.href);
    if (u.hostname === 'covers.openlibrary.org' && !u.searchParams.has('default')) {
      u.searchParams.set('default', 'false');
    }
    return u.href;
  } catch {
    return url;
  }
}

export function CoverPlaceholder({ work, size }: { work: Pick<Work, 'title' | 'authorLine' | 'tint'>; size: CoverSize }) {
  const showText = size !== 'mini' && size !== 'mini-lg';
  const showAuthor = size === 'large' || size === 'xl' || size === 'tile';
  return (
    <div class="cover-ph" style={{ background: TINTS[work.tint] }}>
      {showText && <div class="cover-ph-title">{work.title}</div>}
      {showAuthor && <div class="cover-ph-author">{work.authorLine}</div>}
    </div>
  );
}

export function Cover({ work, size }: { work: Work; size: CoverSize }) {
  const [failed, setFailed] = useState<string | null>(null);
  const url = work.coverUrl && size !== 'mini' && size !== 'mini-lg' ? work.coverUrl : null;
  const [loaded, setLoaded] = useState<string | null>(null);
  const showImg = url && failed !== url;
  return (
    <div class={`cover ${size}`} aria-hidden="true">
      <CoverPlaceholder work={work} size={size} />
      {showImg && (
        <img
          class={loaded === url ? 'loaded' : undefined}
          src={coverSrc(url)}
          alt=""
          loading="lazy"
          decoding="async"
          referrerpolicy="no-referrer"
          onError={() => setFailed(url)}
          onLoad={(e) => {
            if ((e.currentTarget as HTMLImageElement).naturalWidth <= 1) setFailed(url);
            else setLoaded(url);
          }}
        />
      )}
    </div>
  );
}
