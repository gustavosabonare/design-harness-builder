#!/usr/bin/env node
// Step 2 (automatic): opens every page x viewport listed in design-systems/<ds>/_extraction/intake.json with Playwright,
// runs extract/capture.js in the page and saves capture/<page>@<width>.json plus screenshots/.
// Usage: node extract/capture.mjs <ds> [--headed] [--no-screenshots]
// Needs Playwright once: (cd extract && npm install && npx playwright install chromium)
// No Playwright? Use the manual path in extract/PROCEDURE.md (run capture.js in a browser and save the result).
import fs from 'node:fs';
import path from 'node:path';
import { args, dsId, exDir, needIntake, fail, writeFile, P, ROOT } from './lib/common.mjs';

const { pos, opt } = args();
const ds = dsId(pos, 'capture.mjs');
const intake = needIntake(ds);
let chromium;
try { ({ chromium } = await import('playwright')); }
catch { try { ({ chromium } = (await import('node:module')).createRequire(import.meta.url)('playwright')); } catch {} }
if (!chromium) { fail('Playwright is not installed. Run: cd extract && npm install && npx playwright install chromium (or follow the manual path in extract/PROCEDURE.md)');
}

const snippet = fs.readFileSync(P('extract', 'capture.js'), 'utf8');
const launch = { headless: !opt.headed };
if (process.env.PW_CHROMIUM_PATH) launch.executablePath = process.env.PW_CHROMIUM_PATH;
const browser = await chromium.launch(launch);
const shots = !opt['no-screenshots'];
let n = 0;
try {
  for (const vw of intake.viewports) {
    const context = await browser.newContext({ viewport: { width: vw, height: vw >= 1024 ? 900 : 844 }, locale: intake.locale || undefined, deviceScaleFactor: 1 });
    const page = await context.newPage();
    for (const pg of intake.pages) {
      const out = exDir(ds, 'capture', `${pg.slug}@${vw}.json`);
      process.stdout.write(`capture ${pg.url} @${vw} ... `);
      await page.goto(pg.url, { waitUntil: 'load', timeout: 60000 });
      await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
      for (const sel of intake.dismiss || []) await page.locator(sel).first().click({ timeout: 2000 }).catch(() => {});
      // scroll through the page so lazy sections render, then back to the top
      await page.evaluate(async () => {
        const step = window.innerHeight * 0.8;
        for (let y = 0; y < document.documentElement.scrollHeight && y < 30000; y += step) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); }
        window.scrollTo(0, 0); await new Promise((r) => setTimeout(r, 400));
      });
      const json = await page.evaluate(snippet);
      writeFile(out, JSON.stringify(JSON.parse(json), null, 1) + '\n');
      if (shots) {
        await page.screenshot({ path: exDir(ds, 'screenshots', `${pg.slug}@${vw}-fold.png`) });
        await page.screenshot({ path: exDir(ds, 'screenshots', `${pg.slug}@${vw}-full.png`), fullPage: true }).catch(() => {});
      }
      console.log(`ok (${Math.round(json.length / 1024)} KB) -> ${path.relative(ROOT, out)}`);
      n++;
    }
    await context.close();
  }
} finally { await browser.close(); }
console.log(`\n${n} captures. Next: node extract/analyze.mjs ${ds}`);
