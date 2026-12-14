#!/usr/bin/env node
/**
 * Screenshots of every designed state at its device size, for comparison with
 * the design canvas, plus a smoke check: fails on console errors (Chromium
 * reports CSP violations there) or page errors. Needs a running server:
 *
 *   npm run build && npx vite preview --port 4173 &
 *   npm run screenshots               # → screenshots/*.png
 *   BASE=http://localhost:4173/ PARTIAL=1 npm run screenshots   (with VIEWER_DATA=dev-data/partial)
 *
 * Uses Playwright's Chromium; set CHROME=/path/to/chrome to use another build.
 */
import { chromium } from 'playwright';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { stubLookup } from './stub-lookup.mjs';

const BASE = process.env.BASE ?? 'http://localhost:4173/';
const OUT = new URL('../screenshots/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const dir = join(homedir(), '.cache/ms-playwright');
  if (!existsSync(dir)) return undefined;
  const builds = readdirSync(dir).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse();
  for (const b of builds) {
    const p = join(dir, b, 'chrome-linux64/chrome');
    if (existsSync(p)) return p;
  }
  return undefined;
}

const PHONE = { width: 390, height: 844 };
const TABLET = { width: 768, height: 1024 };
const IPAD = { width: 1180, height: 820 };
const DESKTOP = { width: 1280, height: 800 };

const partial = !!process.env.PARTIAL;
const shots = partial
  ? [
      ['P-Search-Partial', PHONE, '#/?q=the%20lathe%20of%20heaven'],
      ['P-About', PHONE, '#/about'],
      ['P-iPad-Partial', IPAD, '#/?q=rogue%20protocol'],
    ]
  : [
      ['B-Search-Empty', PHONE, '#/'],
      ['B-Search', PHONE, '#/?q=le%20guin'],
      ['B-Search-Short', PHONE, '#/?q=zq'],
      ['B-Search-NotFound', PHONE, '#/?q=the%20lathe%20of%20heaven'],
      ['B-Search-Fuzzy', PHONE, '#/?q=piranisi'],
      ['B-Search-ISBN', PHONE, '#/?q=9781250229861'],
      ['B-Search-ISBN-Edition', PHONE, '#/?q=9780143111597', async (p) => p.waitForSelector('.suggestions cite')],
      ['B-Search-ISBN-Missing', PHONE, '#/?q=9780141439518', async (p) => p.waitForSelector('.suggestions cite')],
      ['B-Search-ISBN-SameWork', PHONE, '#/?q=9781408891384', async (p) => p.waitForSelector('.suggestions cite')],
      ['B-Search-ISBN-Unknown', PHONE, '#/?q=9780306406157', async (p) => p.waitForSelector('text=ISBN not recognised')],
      ['B-Detail', PHONE, 'work:The Left Hand of Darkness'],
      ['B-Detail-Cover', PHONE, 'work:Network Effect'],
      ['B-Detail-Merged', PHONE, 'work:Piranesi'],
      ['B-Series', PHONE, 'series:the-murderbot-diaries'],
      ['B-Series-Numbered', PHONE, 'series:earthsea-cycle'],
      ['B-Series-Unnumbered', PHONE, 'series:southern-reach'],
      ['B-Browse', PHONE, '#/browse'],
      ['B-Browse-Filter', PHONE, '#/browse', async (p) => p.getByRole('button', { name: /Filter/ }).click()],
      ['B-About', PHONE, '#/about'],
      ['B-Scan', PHONE, '#/scan'],
      ['B-Author', PHONE, 'author:Ursula K. Le Guin'],
      ['T-Search', TABLET, '#/?q=le%20guin'],
      ['T-Browse', TABLET, '#/browse'],
      ['B-iPad', IPAD, 'work:The Left Hand of Darkness', async (p) => {
        await p.fill('input[type=search]', 'le guin');
      }],
      ['B-iPad-Empty', IPAD, '#/'],
      ['B-Series-iPad', IPAD, 'series:the-murderbot-diaries'],
      ['B-Browse-Desktop', DESKTOP, '#/browse'],
      ['D-About', DESKTOP, '#/about'],
      ['D-Debug', DESKTOP, '#/debug'],
      // 200% zoom on a 390 px phone is a 195 px wide layout
      ['Z-Phone-200pct', { width: 195, height: 422 }, '#/?q=le%20guin'],
      ['Z-Detail-200pct', { width: 195, height: 422 }, 'work:Network Effect'],
    ];

const browser = await chromium.launch({ executablePath: findChrome() });
const problems = [];

// Find a work id / author key by name, through the app's own data.
async function resolve(page, target) {
  if (target.startsWith('#')) return target;
  const [kind, name] = target.split(/:(.*)/s);
  if (kind === 'series') return `#/series/${encodeURIComponent(name)}`;
  const res = await page.evaluate(async () => {
    const lines = (await (await fetch('instances.json')).text()).trim().split('\n').map((l) => JSON.parse(l));
    return Promise.all(lines.map(async (l) => (await fetch(l.url)).ok ? (await fetch(l.url)).json() : null));
  });
  for (const art of res.filter(Boolean)) {
    for (const w of art.works) {
      if (kind === 'work' && w.title === name) return null; // resolved via UI below
      if (kind === 'author') {
        const a = w.authors.find((x) => x.name === name);
        if (a) return `#/author/${encodeURIComponent(a.ol_author_key || a.wikidata_qid || a.match_key)}`;
      }
    }
  }
  return null;
}

for (const [name, viewport, target, action] of shots) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: viewport.width < 900 });
  await stubLookup(context);
  const page = await context.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error' && !(partial && /404/.test(m.text()))) problems.push(`${name}: console: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`${name}: pageerror: ${e.message}`));
  await page.goto(BASE + '#/');
  await page.waitForSelector('.status-pill:not(:has-text("Loading"))');
  let hash = await resolve(page, target);
  if (!hash && target.startsWith('work:')) {
    // search for it and open the first row, as a person would
    const title = target.slice(5);
    await page.fill('input[type=search]', title);
    await page.locator('.result-row').first().click();
    hash = await page.evaluate(() => location.hash);
  }
  await page.goto(BASE + hash);
  await page.evaluate(() => document.fonts.ready);
  process.stdout.write(`${name} `);
  if (action) await action(page);
  await page.waitForTimeout(250);
  await page.screenshot({ path: join(OUT, `${name}.png`) });
  await context.close();
}
await browser.close();

console.log(`wrote ${shots.length} screenshots to ${OUT}`);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
