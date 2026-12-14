/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin, type Connect } from 'vite';
import preact from '@preact/preset-vite';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, normalize, resolve } from 'node:path';
import { coverMode } from './src/lib/covers';
import { LOOKUP_ORIGIN } from './src/data/lookup';
import { lookupEnabled } from './src/lib/flags';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

/**
 * Where `npm run dev` / `npm run preview` read collections from.
 *
 *   VIEWER_DATA=dev-data/sample (default)      two collections, with series
 *   VIEWER_DATA=dev-data/partial               a third collection fails to load
 *   VIEWER_DATA=../bookshop-bandit/fixtures/merge     the management app's merge fixture
 *
 * The directory holds `instances.json` plus each artefact at either
 * `instances/<slug>/catalogue.json` (as published) or `<slug>.json` (as in
 * the bookshop-bandit fixture), and optionally `site.json`. Nothing here is
 * copied into `dist/`.
 */
// Image origins allowed by the CSP. Covers usually come from Open Library, whose
// cover URLs redirect to archive.org, so both are needed.
const DEFAULT_IMG_SRC = 'https://covers.openlibrary.org https://archive.org https://*.archive.org';

const csp = (imgSrc: string, connectSrc: string) => [
  "default-src 'self'",
  `connect-src 'self' ${connectSrc}`.trim(),
  `img-src 'self' data: blob: ${imgSrc}`.trim(),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

function devData(dataDir: string): Plugin {
  const serve: Connect.NextHandleFunction = (req, res, next) => {
    const path = decodeURIComponent(((req as { url?: string }).url ?? '').split('?')[0]);
    if (path !== '/instances.json' && path !== '/site.json' && !path.startsWith('/instances/')) return next();
    const candidates = [join(dataDir, normalize(path))];
    const m = path.match(/^\/instances\/([a-z0-9-]+)\/catalogue\.json$/);
    if (m) candidates.push(join(dataDir, `${m[1]}.json`));
    const file = candidates.find((f) => f.startsWith(dataDir) && existsSync(f) && statSync(f).isFile());
    // site.json is optional: answer an empty one, not a 404 in the console.
    if (!file && path === '/site.json') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end('{}');
      return;
    }
    if (!file) {
      res.statusCode = 404;
      res.end('not found');
      return;
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.end(readFileSync(file));
  };
  return {
    name: 'viewer-dev-data',
    configureServer(server) {
      server.middlewares.use(serve);
    },
    configurePreviewServer(server) {
      server.middlewares.use(serve);
    },
  };
}

/** The CSP goes in the built page only: Vite's dev server injects inline styles. */
function cspMeta(policy: string): Plugin {
  return {
    name: 'viewer-csp-meta',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<meta charset="utf-8" />',
        `<meta charset="utf-8" />\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`,
      );
    },
  };
}

export default defineConfig(({ mode }) => {
  // Shell variables win over .env files (see .env.example).
  const env = loadEnv(mode, process.cwd(), '');
  // index.html uses %VITE_SITE_NAME%, so it needs a value even with no .env.
  process.env.VITE_SITE_NAME = env.VITE_SITE_NAME || 'Our bookshelf';
  // A site built without covers allows no image hosts beyond its own.
  const imgSrc = coverMode(env.VITE_COVERS) !== 'off' ? (env.VIEWER_IMG_SRC ?? DEFAULT_IMG_SRC) : '';

  const connectSrc = lookupEnabled(env.VITE_ISBN_LOOKUP) ? LOOKUP_ORIGIN : '';

  return {
    base: './',
    define: { __APP_VERSION__: JSON.stringify(pkg.version) },
    plugins: [preact(), devData(resolve(env.VIEWER_DATA || 'dev-data/sample')), cspMeta(csp(imgSrc, connectSrc))],
    build: {
      target: 'es2020',
      assetsInlineLimit: 0, // keep fonts and icons as files: nothing inline under the CSP
    },
    test: {
      include: ['tests/**/*.test.ts'],
      environment: 'node',
    },
  };
});
