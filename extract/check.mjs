#!/usr/bin/env node
// Step 7 (automatic): what is still missing before the design system builds, and where each token came from.
// Usage: node extract/check.mjs <ds>                 to-do list + token trace (exit 1 while something blocks the build)
//        node extract/check.mjs <ds> --compare=<ds2>  compare the extracted draft with another design system's tokens.json
//                                                     (used to measure the pipeline against a hand-built design system)
import fs from 'node:fs';
import path from 'node:path';
import { args, dsId, exDir, fail, readJSON, ROOT, P } from './lib/common.mjs';
import { deltaE } from './lib/color.mjs';

const { pos, opt } = args();
const ds = dsId(pos, 'check.mjs');
const dsDir = P('design-systems', ds);
const PLACEHOLDER = /\{\{[A-Za-z_][A-Za-z0-9_|/ .-]*\}\}/g; // same as scripts/build.mjs
const flat = (o, pre = '', acc = {}) => {
  for (const [k, v] of Object.entries(o || {})) {
    if (k.startsWith('$')) continue;
    if (v && typeof v === 'object' && '$value' in v) acc[pre + k] = v.$value;
    else if (v && typeof v === 'object') flat(v, `${pre}${k}.`, acc);
  }
  return acc;
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---------- compare mode ----------
if (opt.compare) {
  const other = String(opt.compare);
  const mineFile = fs.existsSync(exDir(ds, 'tokens.draft.json')) ? exDir(ds, 'tokens.draft.json') : path.join(dsDir, 'tokens.json');
  const refFile = P('design-systems', other, 'tokens.json');
  if (!fs.existsSync(mineFile) || !fs.existsSync(refFile)) fail(`need ${path.relative(ROOT, mineFile)} and ${path.relative(ROOT, refFile)}`);
  const mine = flat(readJSON(mineFile)), ref = flat(readJSON(refFile));
  const contract = readJSON(P('core', 'token-contract.json'));
  const keys = [...new Set([...contract.required, ...contract.optional.filter((k) => k in ref || k in mine)])];
  const num = (v) => (typeof v === 'number' ? v : parseFloat(String(v)) * (String(v).endsWith('rem') ? 16 : 1));
  const rows = [];
  const verdict = (k, a, b) => {
    if (a === undefined) return 'missing';
    if (b === undefined) return 'extra';
    if (same(a, b)) return 'equal';
    if (typeof a === 'string' && typeof b === 'string' && /^#/.test(a) && /^#/.test(b)) return deltaE(a, b) <= 2 ? 'close' : 'different';
    if (Array.isArray(a) && Array.isArray(b)) return String(a[0]).toLowerCase() === String(b[0]).toLowerCase() ? 'equal' : 'different';
    const x = num(a), y = num(b);
    if (!Number.isNaN(x) && !Number.isNaN(y)) return Math.abs(x - y) <= Math.max(0.02, Math.abs(y) * 0.1) ? 'close' : 'different';
    return 'different';
  };
  for (const k of keys) rows.push({ k, a: mine[k], b: ref[k], v: verdict(k, mine[k], ref[k]) });
  const brandRef = Object.keys(ref).filter((k) => k.startsWith('brand.'));
  for (const k of brandRef) rows.push({ k, a: mine[k], b: ref[k], v: verdict(k, mine[k], ref[k]) });
  const count = (v) => rows.filter((r) => r.v === v).length;
  const scored = rows.filter((r) => r.v !== 'extra');
  console.log(`Compare ${path.relative(ROOT, mineFile)} with ${path.relative(ROOT, refFile)}\n`);
  console.log('| Token | Extracted | Reference | Verdict |\n|---|---|---|---|');
  for (const r of rows) console.log(`| ${r.k} | ${r.a === undefined ? '-' : JSON.stringify(r.a)} | ${r.b === undefined ? '-' : JSON.stringify(r.b)} | ${r.v} |`);
  const req = rows.filter((r) => contract.required.includes(r.k));
  const ok = (rs) => rs.filter((r) => r.v === 'equal' || r.v === 'close').length;
  console.log(`\nRequired tokens: ${ok(req)}/${req.length} equal or close (${Math.round((ok(req) / req.length) * 100)}%).`);
  console.log(`All compared: ${count('equal')} equal, ${count('close')} close, ${count('different')} different, ${count('missing')} missing in the extraction (${Math.round((ok(scored) / scored.length) * 100)}% equal or close).`);
  process.exit(0);
}

// ---------- to-do list ----------
if (!fs.existsSync(dsDir)) fail(`design-systems/${ds} does not exist. Run scaffold.mjs first.`);
const blockers = [], notes = [];
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.name === '_extraction' ? [] : e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const files = walk(dsDir);

// 1. decisions
const dFile = exDir(ds, 'decisions.json');
if (fs.existsSync(dFile)) {
  const ds_ = readJSON(dFile).decisions;
  const blocking = ds_.filter((d) => d.choice === null && d.default === null);
  for (const d of blocking) blockers.push(`decision "${d.id}" has no default: answer it in _extraction/decisions.json, then re-run map.mjs`);
  const byDefault = ds_.filter((d) => d.choice === null && d.default !== null);
  if (byDefault.length) notes.push(`${byDefault.length} decision(s) use their default (${byDefault.map((d) => d.id).join(', ')}): confirm or change them in decisions.json`);
}
// 2. placeholders
const ph = [];
for (const f of files.filter((f) => /\.(md|json|tsx?|html|css)$/.test(f))) {
  const m = fs.readFileSync(f, 'utf8').match(PLACEHOLDER);
  if (m) ph.push({ file: path.relative(ROOT, f), fields: [...new Set(m)] });
}
for (const p of ph) blockers.push(`${p.file}: ${p.fields.length} field(s) to fill: ${p.fields.slice(0, 8).join(' ')}${p.fields.length > 8 ? ' ...' : ''}`);
// 3. references per stack
const harnessDir = path.join(dsDir, 'harnesses');
const harnesses = fs.existsSync(harnessDir) ? fs.readdirSync(harnessDir).filter((f) => f.endsWith('.json')).map((f) => readJSON(path.join(harnessDir, f))) : [];
const fm = (txt) => Object.fromEntries((txt.match(/^---\n([\s\S]*?)\n---/)?.[1] || '').split('\n').map((l) => l.match(/^([a-z_]+):\s*(.*)$/)).filter(Boolean).map((m) => [m[1], m[2].trim()]));
for (const h of harnesses) {
  const refDirs = [path.join(dsDir, 'references', h.stack), path.join(dsDir, 'portals', h.portal, 'references', h.stack)];
  const stems = new Set(refDirs.filter(fs.existsSync).flatMap((d) => fs.readdirSync(d).map((f) => f.replace(/\.[^.]+$/, ''))));
  for (const sk of h.skeletons || []) {
    const dirs = [path.join(dsDir, 'portals', h.portal, 'skeletons', sk), path.join(dsDir, 'skeletons', sk), P('core', 'skeletons', sk)];
    const found = dirs.find((d) => fs.existsSync(path.join(d, 'SKELETON.md')));
    if (!found) { blockers.push(`${h.id}: skeleton "${sk}" not found`); continue; }
    const rd = path.join(found, 'references', h.stack);
    if (!fs.existsSync(rd) || !fs.readdirSync(rd).length) blockers.push(`${h.id}: skeleton "${sk}" has no shell component in ${path.relative(ROOT, rd)}/`);
    // every skeleton also needs the HTML shell: the build turns it into the self-contained shells/<id>.html
    const hd = path.join(found, 'references', 'html-tailwind');
    if (h.stack !== 'html-tailwind' && !(fs.existsSync(hd) && fs.readdirSync(hd).some((f) => f.endsWith('.html')))) notes.push(`${h.id}: skeleton "${sk}" has no html-tailwind shell in ${path.relative(ROOT, hd)}/, so the build cannot produce shells/${sk}.html (it warns; --strict fails)`);
  }
  const comps = files.filter((f) => f.endsWith(`${path.sep}COMPONENT.md`));
  for (const c of comps) {
    const ref = fm(fs.readFileSync(c, 'utf8')).reference;
    if (ref && !ref.includes('{{') && !stems.has(ref)) notes.push(`${h.id}: ${path.relative(ROOT, c)} points to reference "${ref}", missing in references/${h.stack}/ (the build warns; --strict fails)`);
  }
}
// 4. token trace
const mFile = exDir(ds, 'mapping.json');
const tFile = path.join(dsDir, 'tokens.json');
const trace = [];
if (fs.existsSync(mFile) && fs.existsSync(tFile)) {
  const mapping = Object.fromEntries(readJSON(mFile).tokens.map((t) => [t.token, t]));
  const now = flat(readJSON(tFile));
  const assumptions = fs.existsSync(path.join(dsDir, 'ASSUMPTIONS.md')) ? fs.readFileSync(path.join(dsDir, 'ASSUMPTIONS.md'), 'utf8') : '';
  for (const [k, v] of Object.entries(now)) {
    const m = mapping[k];
    const state = !m ? 'added by hand' : same(m.value, v) ? 'as extracted' : 'changed after extraction';
    const documented = state === 'as extracted' || assumptions.includes(`\`${k}\``) && assumptions.split('\n').some((l) => l.includes(`\`${k}\``) && l.includes(Array.isArray(v) ? String(v[0]) : String(v)));
    trace.push({ k, state, origin: m?.origin, confidence: m?.confidence, documented });
    if (!documented) notes.push(`token ${k} is ${state} (${JSON.stringify(v)}) but ASSUMPTIONS.md has no row with that value`);
  }
}

// ---------- report ----------
const by = (s) => trace.filter((t) => t.state === s).length;
console.log(`Check: design-systems/${ds}\n`);
if (trace.length) {
  const low = trace.filter((t) => t.state === 'as extracted' && t.confidence === 'low').map((t) => t.k);
  console.log(`Tokens: ${trace.length} (${by('as extracted')} as extracted, ${by('changed after extraction')} changed, ${by('added by hand')} added by hand). Low confidence, still as extracted: ${low.join(', ') || 'none'}.\n`);
}
console.log(blockers.length ? `Blocks the build (${blockers.length}):\n  - ${blockers.join('\n  - ')}` : 'Nothing blocks the build.');
if (notes.length) console.log(`\nTo review (${notes.length}):\n  - ${notes.join('\n  - ')}`);
if (!blockers.length) console.log(`\nNext: ${harnesses.map((h) => `node scripts/build.mjs ${h.id} --strict`).join(' && ') || 'create a harness'}`);
process.exit(blockers.length ? 1 : 0);
