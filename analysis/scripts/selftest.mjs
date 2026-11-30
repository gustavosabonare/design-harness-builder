#!/usr/bin/env node
// Self-test of the extraction pipeline: runs every scripted step (discover offline, no web searches) on every fixture site in analysis/test/sites/<id>/
// inside a temporary copy of the repository and checks the tokens listed in its expect.json.
// The fixtures are deliberately different archetypes (dark institutional, light store, dense news), so a rule
// tuned for one kind of site that breaks another is caught. Needs Playwright (see analysis/steps/03-capture.md).
// Usage: node analysis/scripts/selftest.mjs [--site=<id>] [--print]   (--print dumps every token, to write a new expect.json)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
const SITES = path.join(REPO, 'analysis', 'test', 'sites');
const ids = fs.readdirSync(SITES).filter((d) => fs.existsSync(path.join(SITES, d, 'expect.json')) || opt.site === d).filter((d) => !opt.site || d === opt.site);
if (!ids.length) { console.error('no fixture found in analysis/test/sites/'); process.exit(1); }

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-analysis-'));
for (const d of ['core', 'blueprints', 'scripts', 'analysis'].filter((d) => fs.existsSync(path.join(REPO, d)))) fs.cpSync(path.join(REPO, d), path.join(tmp, d), { recursive: true, filter: (s) => !s.includes('node_modules') });
const env = { ...process.env, HARNESS_ROOT: tmp, NODE_PATH: [path.join(REPO, 'analysis', 'node_modules'), process.env.NODE_PATH].filter(Boolean).join(path.delimiter) };
const run = (script, ...a) => {
  try { return execFileSync(process.execPath, [path.join(REPO, 'analysis', 'scripts', script), ...a], { env, encoding: 'utf8' }); }
  catch (e) { if (script === 'check.mjs') return e.stdout; console.error(e.stdout, e.stderr); throw new Error(`${script} failed`); }
};
const flat = (o, pre = '', out = {}) => { for (const [k, v] of Object.entries(o)) { if (k.startsWith('$')) continue; if (v && typeof v === 'object' && '$value' in v) out[pre + k] = typeof v.$value === 'object' ? JSON.stringify(v.$value) : v.$value; else if (v && typeof v === 'object') flat(v, `${pre}${k}.`, out); } return out; };

let failed = 0, checked = 0;
for (const id of ids) {
  const ex = fs.existsSync(path.join(SITES, id, 'expect.json')) ? JSON.parse(fs.readFileSync(path.join(SITES, id, 'expect.json'), 'utf8')) : { tokens: {} };
  const ds = `fx-${id}`;
  run('new.mjs', ds, pathToFileURL(path.join(SITES, id, 'index.html')).href, `--name=${ex.name || id}`, `--portal=${ex.portal || 'main'}`, `--portal-type=${ex.portal_type || 'institutional'}`);
  run('discover.mjs', ds, '--offline');
  run('capture.mjs', ds, '--no-screenshots');
  run('analyze.mjs', ds);
  run('map.mjs', ds);
  if (ex.decisions) { // answer decisions the way step 6 would, then re-map
    const f = path.join(tmp, 'design-systems', ds, '_extraction', 'decisions.json');
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    for (const q of d.decisions) if (ex.decisions[q.id]) Object.assign(q, ex.decisions[q.id]);
    fs.writeFileSync(f, JSON.stringify(d, null, 2));
    run('map.mjs', ds);
  }
  run('report.mjs', ds);
  run('scaffold.mjs', ds, '--stacks=react-shadcn-tailwind,html-tailwind');
  const check = run('check.mjs', ds);
  const tokens = flat(JSON.parse(fs.readFileSync(path.join(tmp, 'design-systems', ds, 'tokens.json'), 'utf8')));
  if (opt.print) console.log(`--- ${id}\n${JSON.stringify(tokens, null, 1)}`);
  let bad = 0;
  for (const [k, v] of Object.entries(ex.tokens)) {
    checked++;
    const got = v === null ? (k in tokens ? tokens[k] : null) : tokens[k];
    if (got !== v) { bad++; console.log(`FAIL ${id} ${k}: expected ${JSON.stringify(v)}, got ${JSON.stringify(got)}`); }
  }
  if (ex.density) {
    checked++;
    const an = JSON.parse(fs.readFileSync(path.join(tmp, 'design-systems', ds, '_extraction', 'analysis.json'), 'utf8'));
    const got = an.density?.wide?.label ?? null;
    if (got !== ex.density) { bad++; console.log(`FAIL ${id} density: expected ${ex.density}, got ${got} (score ${an.density?.wide?.score})`); }
    const design = fs.readFileSync(path.join(tmp, 'design-systems', ds, 'DESIGN.md'), 'utf8');
    checked++; if (/\{\{DENSITY\}\}/.test(design)) { bad++; console.log(`FAIL ${id} DESIGN.md density field not filled`); }
  }
  for (const re of ex.check_lists || []) { checked++; if (!new RegExp(re).test(check)) { bad++; console.log(`FAIL ${id} check.mjs output does not match /${re}/`); } }
  console.log(`${bad ? 'FAIL' : 'ok  '} ${id}: ${Object.keys(ex.tokens).length} tokens${ex.density ? `, density ${ex.density}` : ''}${bad ? ` (${bad} failed)` : ''}`);
  failed += bad;
}
console.log(failed ? `\n${failed} of ${checked} check(s) failed (workspace kept at ${tmp})` : `\nselftest ok: ${checked} checks on ${ids.length} fixture(s).`);
if (!failed) fs.rmSync(tmp, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
