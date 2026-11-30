#!/usr/bin/env node
// Step 3 (automatic): opens every page x viewport listed in design-systems/<ds>/_extraction/intake.json with Playwright,
// runs analysis/scripts/capture.js in the page and saves capture/<page>@<width>.json plus screenshots/.
// Usage: node analysis/scripts/capture.mjs <ds> [--headed] [--no-screenshots] [--color-scheme=dark]
//   --color-scheme=dark  emulates the system dark preference and writes to capture-<scheme>/ and screenshots/*-<scheme>-*.png
//                        (evidence for a color mode; analyze.mjs only reads capture/, the default mode)
// Needs Playwright once: (cd analysis && npm install && npx playwright install chromium)
// No Playwright? Use the manual path in analysis/steps/03-capture.md (run capture.js in a browser and save the result).
import fs from 'node:fs';
import path from 'node:path';
import { args, dsId, exDir, needIntake, fail, writeFile, P, ROOT } from './lib/common.mjs';

const { pos, opt } = args();
const ds = dsId(pos, 'capture.mjs');
const intake = needIntake(ds);
const scheme = opt['color-scheme'] ? String(opt['color-scheme']).toLowerCase() : null;
if (scheme && !['dark', 'light'].includes(scheme)) fail('--color-scheme must be dark or light');
let chromium;
try { ({ chromium } = await import('playwright')); }
catch { try { ({ chromium } = (await import('node:module')).createRequire(import.meta.url)('playwright')); } catch {} }
if (!chromium) { fail('Playwright is not installed. Run: cd analysis && npm install && npx playwright install chromium (or follow the manual path in analysis/steps/03-capture.md)');
}

const snippet = fs.readFileSync(P('analysis', 'scripts', 'capture.js'), 'utf8');
const launch = { headless: !opt.headed };
if (process.env.PW_CHROMIUM_PATH) launch.executablePath = process.env.PW_CHROMIUM_PATH;
const browser = await chromium.launch(launch);
const shots = !opt['no-screenshots'];
let n = 0;
try {
  for (const vw of intake.viewports) {
    const context = await browser.newContext({ viewport: { width: vw, height: vw >= 1024 ? 900 : 844 }, locale: intake.locale || undefined, deviceScaleFactor: 1, ...(scheme ? { colorScheme: scheme } : {}) });
    const page = await context.newPage();
    for (const pg of intake.pages) {
      const out = exDir(ds, scheme ? `capture-${scheme}` : 'capture', `${pg.slug}@${vw}.json`);
      process.stdout.write(`capture ${pg.url} @${vw} ... `);
      await page.goto(pg.url, { waitUntil: 'load', timeout: 60000 });
      await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
      for (const sel of intake.dismiss || []) await page.locator(sel).first().click({ timeout: 2000 }).catch(() => {});
      // scroll through the page so lazy sections render, then back to the top
      // and wait until the visible text stops changing (web components and client-side rendering hydrate late;
      // measuring too early undercounts text and inflates the density "airy" reading)
      await page.evaluate(async () => {
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        const settle = async () => { let last = -1, same = 0; for (let i = 0; i < 20 && same < 3; i++) { await sleep(500); const n = document.body.innerText.length; same = n === last ? same + 1 : 0; last = n; } };
        await settle();
        const step = window.innerHeight * 0.8;
        for (let y = 0; y < document.documentElement.scrollHeight && y < 30000; y += step) { window.scrollTo(0, y); await sleep(150); }
        window.scrollTo(0, 0); await settle();
      });
      const json = await page.evaluate(snippet);
      writeFile(out, JSON.stringify(JSON.parse(json), null, 1) + '\n');
      if (shots) {
        await page.screenshot({ path: exDir(ds, 'screenshots', `${pg.slug}@${vw}${scheme ? `-${scheme}` : ''}-fold.png`) });
        await page.screenshot({ path: exDir(ds, 'screenshots', `${pg.slug}@${vw}${scheme ? `-${scheme}` : ''}-full.png`), fullPage: true }).catch(() => {});
      }
      console.log(`ok (${Math.round(json.length / 1024)} KB) -> ${path.relative(ROOT, out)}`);
      n++;
    }
    await context.close();
  }
} finally { await browser.close(); }
console.log(scheme ? `\n${n} captures in capture-${scheme}/ (evidence for the ${scheme} mode: compare with capture/ in step 10).` : `\n${n} captures. Next: node analysis/scripts/analyze.mjs ${ds}`);
