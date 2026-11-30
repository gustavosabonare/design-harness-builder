// Shared helpers for the extraction scripts. No dependencies.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// HARNESS_ROOT lets selftest.mjs run the pipeline in a throwaway copy of the repository
export const ROOT = process.env.HARNESS_ROOT ? path.resolve(process.env.HARNESS_ROOT) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const P = (...p) => path.join(ROOT, ...p);
export const fail = (msg) => { console.error(`ERROR: ${msg}`); process.exit(1); };
export const readJSON = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
export const writeFile = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
export const writeJSON = (f, o) => writeFile(f, JSON.stringify(o, null, 2) + '\n');

// Arguments: positional ids plus --flag / --key=value
export const args = (argv = process.argv.slice(2)) => {
  const pos = [], opt = {};
  for (const a of argv) {
    if (a.startsWith('--')) { const [k, ...v] = a.slice(2).split('='); opt[k] = v.length ? v.join('=') : true; }
    else pos.push(a);
  }
  return { pos, opt };
};

export const dsId = (pos, script) => {
  const id = pos[0];
  if (!id) fail(`pass the design system id. E.g.: node analysis/scripts/${script} acme`);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) fail(`design system id must be kebab-case: "${id}"`);
  return id;
};
export const exDir = (ds, ...p) => P('design-systems', ds, '_extraction', ...p);
export const needIntake = (ds) => {
  const f = exDir(ds, 'intake.json');
  if (!fs.existsSync(f)) fail(`missing ${path.relative(ROOT, f)}. Run: node analysis/scripts/new.mjs ${ds} <url>`);
  return readJSON(f);
};
export const slugOf = (url) => {
  try {
    const u = new URL(url);
    if (u.protocol === 'file:') return path.basename(u.pathname).replace(/\.[a-z]+$/i, '').toLowerCase() || 'page';
    const s = (u.pathname.replace(/\/+$/, '') || '/home').replace(/^\//, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
    return s || 'home';
  } catch { return 'page'; }
};
export const captureFiles = (ds) => {
  const dir = exDir(ds, 'capture');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => path.join(dir, f));
};
export const today = () => new Date().toISOString().slice(0, 10);
