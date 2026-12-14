/**
 * Cover image, or CoverPlaceholder when `cover_url` is absent, fails to load,
 * or the site is built without covers (VITE_COVERS=off). See lib/covers.ts.
 * Placeholder tint = hash(work.id) mod 6, so a book keeps its colour across
 * visits. Title text scales with the block (container query units). Always
 * aria-hidden: the row text names the book.
 */
import { useState } from 'preact/hooks';
import { TINTS, type Work } from '../data/catalogue';
import { COVERS } from '../config';
import { coverFailed, coverPixels, coverSrc, markCoverFailed } from '../lib/covers';

export type CoverSize = 'row' | 'mini' | 'mini-lg' | 'large' | 'xl' | 'tile';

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
  const url = COVERS !== 'off' && work.coverUrl && size !== 'mini' && size !== 'mini-lg' ? work.coverUrl : null;
  const place = size === 'large' || size === 'xl' ? 'page' : 'list';
  const src = url ? coverSrc(url, coverPixels(COVERS, place), location.href) : null;
  const [failed, setFailed] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<string | null>(null);
  const fail = (s: string) => {
    markCoverFailed(s);
    setFailed(s);
  };
  const showImg = src && failed !== src && !coverFailed(src);
  return (
    <div class={`cover ${size}`} aria-hidden="true">
      <CoverPlaceholder work={work} size={size} />
      {showImg && (
        <img
          class={loaded === src ? 'loaded' : undefined}
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          referrerpolicy="no-referrer"
          onError={() => fail(src)}
          onLoad={(e) => {
            if ((e.currentTarget as HTMLImageElement).naturalWidth <= 1) fail(src);
            else setLoaded(src);
          }}
        />
      )}
    </div>
  );
}
