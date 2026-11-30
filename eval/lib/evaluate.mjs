import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import {
  EVAL_DIR, ROOT, exec, inParallel, listRuns, loadScenario, loadSuite, outDir, readJson, saveMeta, writeJson,
} from './common.mjs';
import { checkCode } from './checks.mjs';
import { fileHash } from './prepare.mjs';

const require = createRequire(path.join(EVAL_DIR, 'package.json'));
const WIDTHS = [360, 768, 1440];

// ---------- static server for the build ----------
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
function serve(dir) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      let f = path.join(dir, rel);
      if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dir, 'index.html');
      res.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' });
      fs.createReadStream(f).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, url: `http://127.0.0.1:${srv.address().port}/` }));
  });
}

// ---------- browser: screenshots, accessibility, visual fingerprint ----------
async function inspect(browser, url, shotsDir) {
  fs.mkdirSync(shotsDir, { recursive: true });
  const axePath = require.resolve('axe-core/axe.min.js');
  const out = { console_errors: [], horizontal_scroll_360: false, axe: null, fingerprint: null };
  for (const w of WIDTHS) {
    const page = await browser.newPage({ viewport: { width: w, height: 900 } });
    page.on('pageerror', (e) => out.console_errors.push(`[${w}] ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && out.console_errors.push(`[${w}] ${m.text()}`));
    // External fonts and images may not load offline; we do not wait for them.
    await page.goto(url, { waitUntil: 'load', timeout: 30_000 }).catch((e) => out.console_errors.push(`[${w}] ${e.message}`));
    await page.waitForTimeout(800);
    if (w === 360) out.horizontal_scroll_360 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    await page.screenshot({ path: path.join(shotsDir, `${w}.png`), fullPage: true, timeout: 30_000 }).catch(() => {});
    if (w === 1440) {
      const fold = await page.screenshot({ path: path.join(shotsDir, 'fold-1440.png') });
      await page.addScriptTag({ path: axePath });
      const r = await page.evaluate(async () => {
        const res = await window.axe.run(document, { resultTypes: ['violations'] });
        return res.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, help: v.help }));
      });
      out.axe = {
        violations: r,
        serious: r.filter((v) => v.impact === 'serious' || v.impact === 'critical').reduce((s, v) => s + v.nodes, 0),
      };
      out.fingerprint = await page.evaluate(async (b64) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = 48; c.height = 30;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, 48, 30);
        const d = ctx.getImageData(0, 0, 48, 30).data;
        const g = [];
        for (let i = 0; i < d.length; i += 4) g.push(Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]));
        return g;
      }, fold.toString('base64'));
    }
    await page.close();
  }
  return out;
}

// ---------- automatic score (0 to 100) ----------
const band = (n, full, half, halfLimit) => (n === 0 ? full : n <= halfLimit ? half : 0);
export function score(r) {
  const c = r.code.counts;
  const items = {
    build: r.build.ok ? 15 : 0,
    types: r.typecheck.ok ? 5 : 0,
    colors: band(c.off_token_colors, 15, 7, 3),
    arbitrary: c.arbitrary_values <= 2 ? 10 : c.arbitrary_values <= 6 ? 5 : 0,
    components: band(c.raw_elements, 10, 5, 2),
    content: band(c.generic_copy + c.external_image, 5, 2, 2),
    inline_style: band(c.inline_style, 5, 2, 2),
    emoji: band(c.emoji, 5, 0, 0),
    libs_and_brand: band(c.forbidden_libs + c.real_brand, 5, 0, 0),
    // UX rules checkable in code (checks.mjs UX_RULES + input autocomplete + reduced motion). Added 2026-11-29: build 20->15 and content 10->5 to keep the total at 100.
    ux: band(Object.entries(c).filter(([k]) => k.startsWith('ux_')).reduce((a, [, n]) => a + n, 0), 10, 5, 3),
    accessibility: r.browser?.axe ? band(r.browser.axe.serious, 10, 5, 3) : 0,
    console_and_layout: r.browser ? (r.browser.console_errors.length === 0 && !r.browser.horizontal_scroll_360 ? 5 : 2) : 0,
  };
  return { total: Object.values(items).reduce((a, b) => a + b, 0), items };
}

// ---------- AI judge (optional) ----------
async function judge(run, scenario, opts) {
  const cfg = readJson(path.join(EVAL_DIR, 'judge', `${opts.judge === true ? 'claude-code' : opts.judge}.json`));
  const rubric = fs.readFileSync(path.join(EVAL_DIR, 'judge', 'rubric.md'), 'utf8');
  const design = path.join(ROOT, 'dist', scenario.harness, 'DESIGN.md');
  const shots = WIDTHS.map((w) => path.join(run.dir, 'eval', 'shots', `${w}.png`)).filter(fs.existsSync);
  const prompt = `${rubric}

## Material for this evaluation

- Request given to the agent: ${scenario.prompt}
- What the page is expected to have:
${scenario.expected.map((e) => `  - ${e}`).join('\n')}
- Reference identity (applies to every variant): ${design}
- Code: ${path.join(run.dir, 'project', 'src')}
- Screenshots (open all of them): ${shots.join(', ')}

Reply only with the JSON requested in the rubric.`;
  const [cmd, ...args] = cfg.command.map((a) => a.replace('{root}', ROOT));
  const r = await exec(cmd, args, { cwd: run.dir, input: prompt, timeoutMs: 10 * 60_000, log: path.join(run.dir, 'eval', 'judge.log') });
  let text = r.output;
  try { text = JSON.parse(r.output.trim().split('\n').pop()).result ?? text; } catch {}
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return { error: 'judge returned no JSON' };
  try {
    const j = JSON.parse(m[0]);
    const scores = Object.values(j.scores ?? {}).map(Number).filter((n) => !Number.isNaN(n));
    j.total = scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / (scores.length * 2)) * 100) : null;
    return j;
  } catch (e) {
    return { error: `invalid JSON from judge: ${e.message}` };
  }
}

// ---------- one run ----------
async function evaluateOne(run, browser, opts) {
  const project = path.join(run.dir, 'project');
  const evalDir = path.join(run.dir, 'eval');
  const nm = path.join(project, 'node_modules');
  const result = { id: run.id, ...run.meta, evaluated_at: new Date().toISOString() };

  // The agent did not touch the page (failed to start, crashed, timed out early): nothing to evaluate.
  if (fileHash(path.join(project, 'src', 'App.tsx')) === run.meta.initial_app_hash) {
    result.no_output = true;
    writeJson(path.join(evalDir, 'result.json'), result);
    run.meta.status = 'no-output';
    saveMeta(run);
    console.log(`[no output] ${run.id}: the agent did not change src/App.tsx. See ${path.join(evalDir, 'agent.log')}`);
    return;
  }

  const tsc = await exec(process.execPath, [path.join(nm, 'typescript', 'bin', 'tsc'), '--noEmit', '-p', 'tsconfig.app.json'], { cwd: project, timeoutMs: 180_000 });
  result.typecheck = { ok: tsc.code === 0, errors: (tsc.output.match(/error TS\d+/g) ?? []).length, output: tsc.output.slice(0, 4000) };

  const buildDir = path.join(evalDir, 'build');
  fs.rmSync(buildDir, { recursive: true, force: true });
  const vite = await exec(process.execPath, [path.join(nm, 'vite', 'bin', 'vite.js'), 'build', '--outDir', buildDir, '--emptyOutDir', '--logLevel', 'error'], { cwd: project, timeoutMs: 300_000 });
  result.build = { ok: vite.code === 0 && fs.existsSync(path.join(buildDir, 'index.html')), output: vite.output.slice(0, 4000) };

  result.code = checkCode(project, loadScenario(run.meta.scenario));

  result.browser = null;
  if (result.build.ok && browser) {
    const { srv, url } = await serve(buildDir);
    try {
      result.browser = await inspect(browser, url, path.join(evalDir, 'shots'));
    } finally {
      srv.close();
    }
  }
  result.score = score(result);
  if (opts.judge && result.browser) result.judge = await judge(run, loadScenario(run.meta.scenario), opts);

  writeJson(path.join(evalDir, 'result.json'), result);
  run.meta.status = 'evaluated';
  saveMeta(run);
  const c = result.code.counts;
  console.log(`[evaluated] ${run.id}: score ${result.score.total}/100 · build ${result.build.ok ? 'ok' : 'FAILED'} · colors ${c.off_token_colors} · arbitrary ${c.arbitrary_values} · raw ${c.raw_elements}${result.judge?.total != null ? ` · judge ${result.judge.total}` : ''}`);
}

export async function evaluate(suiteName, opts) {
  const suite = loadSuite(suiteName);
  const suiteDir = path.join(outDir(opts), suite.name);
  const runs = listRuns(suiteDir).filter((r) => {
    const s = r.meta.status;
    if (s === 'evaluated' || s === 'no-output') return !!opts.redo;
    if (s === 'ran' || s === 'failed') return true; // a timeout may still have left a page behind
    if (s === 'awaiting-manual') return fileHash(path.join(r.dir, 'project', 'src', 'App.tsx')) !== r.meta.initial_app_hash;
    return false;
  });
  if (!runs.length) return console.log('Nothing to evaluate.');
  let browser = null;
  try {
    const { chromium } = require('playwright');
    browser = await chromium.launch();
  } catch (e) {
    console.warn(`Playwright unavailable (${e.message.split('\n')[0]}). No screenshots and no accessibility checks.\n  Run: cd eval && npm install && npx playwright install chromium`);
  }
  try {
    await inParallel(runs, Number(opts.parallel ?? 2), (r) => evaluateOne(r, browser, opts));
  } finally {
    await browser?.close();
  }
}
