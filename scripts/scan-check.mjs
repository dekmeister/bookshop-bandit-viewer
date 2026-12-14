#!/usr/bin/env node
/**
 * Exercises the scan flow (VW-07) against a running preview server with
 * Chromium's fake camera. Decoding is stubbed: a fake BarcodeDetector returns
 * the ISBN given in SCAN_ISBN, so this checks the flow, not the decoder.
 *
 *   npx vite preview --port 4173 &   node scripts/scan-check.mjs
 */
import { chromium } from 'playwright';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { stubLookup } from './stub-lookup.mjs';

const BASE = process.env.BASE ?? 'http://localhost:4173/';
const OUT = new URL('../screenshots/', import.meta.url).pathname;
const dir = join(homedir(), '.cache/ms-playwright');
const chrome = process.env.CHROME ?? (existsSync(dir)
  ? readdirSync(dir).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()
      .map((b) => join(dir, b, 'chrome-linux64/chrome')).find(existsSync)
  : undefined);

const fail = (msg) => { console.error('FAIL', msg); process.exitCode = 1; };
const stub = (isbn) => `
  window.BarcodeDetector = class {
    static async getSupportedFormats() { return ['ean_13']; }
    constructor() { this.n = 0; }
    async detect() { return ++this.n > 5 ? [{ rawValue: ${JSON.stringify(isbn)} }] : []; }
  };`;

async function run(name, { isbn, allow }) {
  const browser = await chromium.launch({
    executablePath: chrome,
    args: allow ? ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] : [],
  });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  if (allow) await ctx.grantPermissions(['camera']);
  await stubLookup(ctx);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(stub(isbn));
  await page.goto(BASE + '#/');
  await page.waitForSelector('.status-pill:not(:has-text("Loading"))');
  await page.click('a[aria-label="Scan a barcode"]');
  if (!allow) {
    // permission screen first, then the camera is refused
    await page.getByRole('button', { name: 'Allow camera' }).click();
    await page.waitForSelector('.hint-note', { timeout: 5000 }).catch(() => fail(`${name}: no ISBN hint after refusal`));
    const focused = await page.evaluate(() => document.activeElement?.getAttribute('type'));
    if (focused !== 'search') fail(`${name}: field not focused after refusal (${focused})`);
    await page.screenshot({ path: join(OUT, `${name}.png`) });
  } else {
    // already allowed: goes straight to the camera, then the sheet
    await page.waitForSelector('.sheet', { timeout: 10000 }).catch(() => fail(`${name}: no result sheet`));
    if (name === 'B-Scan-Unknown') {
      await page.waitForSelector('.sheet >> text=ISBN not recognised', { timeout: 5000 }).catch(() => fail(`${name}: no unknown answer`));
    } else if (name !== 'B-Scan-Result') {
      await page.waitForSelector('.sheet .suggestions cite', { timeout: 5000 }).catch(() => fail(`${name}: no lookup`));
    }
    await page.waitForTimeout(400);
    await page.screenshot({ path: join(OUT, `${name}.png`) });
    const sheet = await page.textContent('.sheet');
    console.log(`${name}: ${sheet.replace(/\s+/g, ' ').trim()}`);
    const paused = await page.evaluate(() => document.querySelector('video')?.paused);
    if (!paused) fail(`${name}: frame not frozen`);
    await page.getByRole('button', { name: 'Scan another' }).click();
    await page.waitForSelector('.sheet', { state: 'detached' }).catch(() => fail(`${name}: sheet did not close`));
    await page.waitForSelector('.sheet', { timeout: 10000 }).catch(() => fail(`${name}: no sheet after scanning again`));
  }
  if (errors.length) fail(`${name}: ${errors.join('; ')}`);
  await browser.close();
}

await run('B-Scan-Result', { isbn: '9781250229861', allow: true });
await run('B-Scan-Missing', { isbn: '9780141439518', allow: true });
await run('B-Scan-Edition', { isbn: '9780143111597', allow: true });
await run('B-Scan-Unknown', { isbn: '9780306406157', allow: true });
await run('B-Scan-Refused', { isbn: '9781250229861', allow: false });
console.log(process.exitCode ? 'scan check failed' : 'scan check ok');
