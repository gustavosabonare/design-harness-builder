#!/usr/bin/env node
// Builds design-systems/<ds>/harnesses/<id>.json into dist/<id>/. Deterministic: the AI never retypes these files.
// Layers, from shared to specific: core/ -> design-systems/<ds>/ -> design-systems/<ds>/portals/<portal>/.
// Usage: node scripts/build.mjs <harness-id>     (node scripts/build.mjs --list shows them all)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildAssets } from './assets.mjs';
import { buildShell } from './shell.mjs';
import { themeCss } from '../core/stacks/html-tailwind/generator.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = (...p) => path.join(ROOT, ...p);
const errors = [];
const warnings = [];
const STRICT = process.argv.includes('--strict'); // warnings become errors
const fail = (msg) => { console.error(`ERROR: ${msg}`); process.exit(1); };

// ---------- find the harness ----------
const allHarnesses = () => {
  const out = [];
  const dsRoot = P('design-systems');
  for (const ds of fs.existsSync(dsRoot) ? fs.readdirSync(dsRoot) : []) {
    const dir = path.join(dsRoot, ds, 'harnesses');
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) if (f.endsWith('.json')) out.push({ id: f.slice(0, -5), ds, file: path.join(dir, f) });
  }
  return out;
};
const id = process.argv.slice(2).find((a) => !a.startsWith('--') || a === '--list');
if (id === '--list') {
  for (const h of allHarnesses()) console.log(`${h.id}  (design-systems/${h.ds}/harnesses/${h.id}.json)`);
  process.exit(0);
}
if (!id) fail('pass the harness id. E.g.: node scripts/build.mjs acme-store-react [--strict] (or --list)');
const matches = allHarnesses().filter((h) => h.id === id);
if (!matches.length) fail(`harness "${id}" not found in design-systems/*/harnesses/. Run with --list.`);
if (matches.length > 1) fail(`harness id "${id}" exists in more than one design system: ${matches.map((m) => m.ds).join(', ')}`);
const harness = JSON.parse(fs.readFileSync(matches[0].file, 'utf8'));
if (harness.design_system !== matches[0].ds) fail(`${path.relative(ROOT, matches[0].file)}: design_system must be "${matches[0].ds}"`);

const dsDir = P('design-systems', harness.design_system);
const portalDir = path.join(dsDir, 'portals', harness.portal ?? '');
const stackDir = P('core', 'stacks', harness.stack);
if (!harness.portal || !fs.existsSync(portalDir)) fail(`portal not found: design-systems/${harness.design_system}/portals/${harness.portal}`);
if (!fs.existsSync(stackDir)) fail(`stack not found: core/stacks/${harness.stack}`);
// most specific first: portal, design system, core
const lookup = (...rel) => [path.join(portalDir, ...rel), path.join(dsDir, ...rel), P('core', ...rel)];
const templateDirs = (harness.templates ?? []).map((t) => {
  const dir = lookup('templates', t).find((d) => fs.existsSync(path.join(d, 'TEMPLATE.md')));
  if (!dir) fail(`template "${t}" not found in the portal, the design system or core/templates`);
  return [t, dir];
});
// skeletons (page shells): portal, then design system; the first one listed is the default for templates without "skeleton:"
const skeletonDirs = (harness.skeletons ?? []).map((s) => {
  // portal, then design system only: a shell is always brand-specific (blueprints/skeleton/starters/ are starting points to copy)
  const dir = lookup('skeletons', s).slice(0, 2).find((d) => fs.existsSync(path.join(d, 'SKELETON.md')));
  if (!dir) fail(`skeleton "${s}" not found in the portal or the design system (start one from blueprints/skeleton/starters/)`);
  return [s, dir];
});
const defaultSkeleton = skeletonDirs[0]?.[0];
for (const f of ['DESIGN.md', 'tokens.json']) if (!fs.existsSync(path.join(dsDir, f))) fail(`missing design-systems/${harness.design_system}/${f}`);
if (!fs.existsSync(path.join(portalDir, 'PRODUCT.md'))) fail(`missing ${path.relative(ROOT, portalDir)}/PRODUCT.md`);

// ---------- helpers ----------
const read = (f) => fs.readFileSync(f, 'utf8');
const PLACEHOLDER = /\{\{[A-Za-z_][A-Za-z0-9_|/ .-]*\}\}/g;
const clean = (txt) =>
  txt
    .replace(/<!--\s*(MODEL|FILL)[\s\S]*?-->\s*\n?/g, '')
    .replace(/<!--\s*OPTIONAL[^>]*-->\s*\n?/g, '')
    .replace(/\n{3,}/g, '\n\n');
const frontmatter = (txt) => {
  const m = txt.match(/^---\n([\s\S]*?)\n---\n?/);
  const data = {};
  if (m) for (const l of m[1].split('\n')) {
    const k = l.match(/^([A-Za-z_-]+):\s*(.*)$/);
    if (k) data[k[1]] = k[2].trim();
  }
  return { data, body: m ? txt.slice(m[0].length) : txt, raw: m ? m[1] : '' };
};

// ---------- tokens ----------
// Portal overrides are merged over the design system: a token ($value object) in the portal replaces the same token.
const merge = (base, over) => {
  const out = { ...base };
  for (const [k, v] of Object.entries(over)) {
    if (k.startsWith('$')) continue;
    const isToken = v && typeof v === 'object' && '$value' in v;
    out[k] = !isToken && v && typeof v === 'object' && base[k] && typeof base[k] === 'object' ? merge(base[k], v) : v;
  }
  return out;
};
const dsTokens = JSON.parse(read(path.join(dsDir, 'tokens.json')));
const portalTokensFile = path.join(portalDir, 'tokens.json');
const portalTokens = fs.existsSync(portalTokensFile) ? JSON.parse(read(portalTokensFile)) : {};
const tokens = merge(dsTokens, portalTokens);
tokens.$description = `Merged tokens: design-systems/${harness.design_system}/tokens.json + portals/${harness.portal}/tokens.json. Generated; do not edit.`;
const flat = new Map();
(function walk(node, prefix) {
  for (const [k, v] of Object.entries(node)) {
    if (k.startsWith('$')) continue;
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && '$value' in v) flat.set(key, v);
    else if (v && typeof v === 'object') walk(v, key);
  }
})(tokens, '');

const contract = JSON.parse(read(P('core', 'token-contract.json')));
const known = new Set([...contract.required, ...contract.optional]);
for (const req of contract.required) {
  if (!flat.has(req)) errors.push(`required token missing after merging design system + portal: ${req}`);
}
for (const k of flat.keys()) {
  const ok = known.has(k) || k.startsWith(contract.brand_prefix) || /^type\.[^.]+\.(case|font)$/.test(k);
  if (!ok) errors.push(`token outside the contract: ${k} (rename it or move it under brand.*)`);
}
if (new RegExp(PLACEHOLDER.source).test(JSON.stringify(tokens))) errors.push(`tokens of ${harness.design_system}/${harness.portal} still have {{...}}`);

// ---------- color modes ----------
// tokens.json holds the default mode; `$extensions.modes.default` names it (e.g. "light"). Every other mode is
// modes/<mode>.json in the design system (and optionally in the portal, merged over it) with ONLY the colors that change
// (color.* and brand.color.*, names that exist in tokens.json). All modes ship in the same harness: a mode is never a
// harness, a portal or a design system of its own. A harness may keep a subset with "modes": ["light"].
const flatten = (node) => {
  const m = new Map();
  (function walk(n, prefix) {
    for (const [k, v] of Object.entries(n)) {
      if (k.startsWith('$')) continue;
      const key = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && '$value' in v) m.set(key, v);
      else if (v && typeof v === 'object') walk(v, key);
    }
  })(node, '');
  return m;
};
const modeCfg = { ...(dsTokens.$extensions?.modes ?? {}), ...(portalTokens.$extensions?.modes ?? {}) };
const modeDirs = [path.join(dsDir, 'modes'), path.join(portalDir, 'modes')];
const modeNames = [...new Set(modeDirs.filter((d) => fs.existsSync(d)).flatMap((d) => fs.readdirSync(d).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5))))].sort();
const defaultMode = modeCfg.default ?? null;
const modes = []; // { name, scheme, tokens: Map of overrides, flat: Map of all tokens in that mode }
const schemeOf = (map) => {
  const v = String(map.get('color.background')?.$value ?? '');
  const m = v.match(/^#([0-9a-f]{6})/i);
  if (!m) return null;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.18 ? 'dark' : 'light';
};
if (modeNames.length) {
  if (!defaultMode) errors.push(`modes/ has ${modeNames.join(', ')}: name the mode of tokens.json in its "$extensions": { "modes": { "default": "light" } }`);
  if (modeNames.includes(defaultMode)) errors.push(`modes/${defaultMode}.json: "${defaultMode}" is the default mode, its values belong in tokens.json`);
  const wanted = harness.modes ?? [defaultMode, ...modeNames];
  for (const m of wanted) if (m !== defaultMode && !modeNames.includes(m)) errors.push(`harness "modes" lists "${m}", but there is no modes/${m}.json`);
  if (harness.modes && !harness.modes.includes(defaultMode)) errors.push(`harness "modes" must include the default mode "${defaultMode}" (tokens.json)`);
  for (const name of modeNames.filter((n) => n !== defaultMode && wanted.includes(n))) {
    const [dsF, ptF] = modeDirs.map((d) => path.join(d, `${name}.json`));
    const over = merge(fs.existsSync(dsF) ? JSON.parse(read(dsF)) : {}, fs.existsSync(ptF) ? JSON.parse(read(ptF)) : {});
    const o = flatten(over);
    for (const k of o.keys()) {
      if (!/^(brand\.)?color\./.test(k)) errors.push(`modes/${name}.json: only colors change between modes (color.*, brand.color.*), not ${k}`);
      else if (!flat.has(k)) errors.push(`modes/${name}.json: ${k} is not in tokens.json (a mode changes existing tokens; add it to tokens.json first)`);
    }
    if (new RegExp(PLACEHOLDER.source).test(JSON.stringify(over))) errors.push(`modes/${name}.json still has {{...}}`);
    const all = new Map(flat);
    for (const [k, v] of o) all.set(k, v);
    modes.push({ name, tokens: o, flat: all, scheme: over.$extensions?.scheme ?? schemeOf(all) });
  }
} else if (harness.modes && harness.modes.length > 1) errors.push(`harness "modes" lists ${harness.modes.join(', ')}, but the design system has no modes/ folder`);
const defaultScheme = modeCfg.scheme ?? schemeOf(flat);
const modeOpts = modes.length ? { defaultMode, defaultScheme, followSystem: !!modeCfg['follow-system'], modes: modes.map(({ name, scheme, tokens: t }) => ({ name, scheme, tokens: t })) } : {};
if (modes.length) tokens.$extensions = { ...(tokens.$extensions ?? {}), modes: { default: defaultMode, scheme: defaultScheme, 'follow-system': !!modeCfg['follow-system'], others: Object.fromEntries(modes.map((m) => [m.name, (() => { const o = {}; for (const [k, v] of m.tokens) o[k] = v.$value; return o; })()])) } };
// one harness per portal and stack: a second one that only differs by mode is the mistake modes/ replaces
for (const h of allHarnesses().filter((x) => x.ds === harness.design_system && x.id !== harness.id)) {
  let other; try { other = JSON.parse(fs.readFileSync(h.file, 'utf8')); } catch { continue; }
  if (other.portal === harness.portal && other.stack === harness.stack) errors.push(`harnesses "${harness.id}" and "${h.id}" share portal "${harness.portal}" and stack "${harness.stack}": light and dark (or any color mode) go in modes/ of ONE harness, not in two`);
}
if (/(^|-)(dark|light)(-|$)/.test(harness.id) && !modes.length) warnings.push(`harness id "${harness.id}" names a color mode: modes belong in design-systems/${harness.design_system}/modes/, inside one harness`);

// ---------- DESIGN.md with token frontmatter (Google DESIGN.md format) ----------
const design = frontmatter(read(path.join(dsDir, 'DESIGN.md')));
const rulesFile = path.join(portalDir, 'RULES.md');
const rules = fs.existsSync(rulesFile) ? frontmatter(read(rulesFile)) : null;
const portalName = rules?.data.name ?? harness.portal;
const portalSection = rules
  ? `\n## Portal rules: ${portalName}\n\n> These rules are specific to the **${portalName}** portal and win over the sections above when they conflict.\n\n${clean(rules.body).trim().replace(/^## /gm, '### ')}\n`
  : '';
const val = (k) => {
  const t = flat.get(k);
  if (!t) return undefined;
  if (Array.isArray(t.$value)) return t.$type === 'fontFamily' ? t.$value[0] : `cubic-bezier(${t.$value.join(', ')})`;
  return t.$value;
};
const yaml = [];
yaml.push('colors:');
for (const [k] of flat) if (k.startsWith('color.')) yaml.push(`  ${k.slice(6)}: "${val(k)}"`);
for (const [k] of flat) if (k.startsWith('brand.color.')) yaml.push(`  brand-${k.slice(12)}: "${val(k)}"`);
yaml.push('typography:');
const roles = [...new Set([...flat.keys()].filter((k) => k.startsWith('type.')).map((k) => k.split('.')[1]))];
for (const r of roles) {
  const fam = flat.get(`type.${r}.font`)?.$value ?? (r.startsWith('display') ? 'display' : 'body');
  yaml.push(`  ${r}:`);
  yaml.push(`    fontFamily: "${val(`font.${fam}`)}"`);
  yaml.push(`    fontSize: ${val(`type.${r}.size`)}`);
  yaml.push(`    fontWeight: ${val(`type.${r}.weight`)}`);
  yaml.push(`    lineHeight: ${val(`type.${r}.line-height`)}`);
  yaml.push(`    letterSpacing: ${val(`type.${r}.tracking`)}`);
}
yaml.push('rounded:');
for (const [k] of flat) if (k.startsWith('radius.')) yaml.push(`  ${k.slice(7)}: ${val(k)}`);
yaml.push('spacing:');
yaml.push(`  unit: ${val('space.unit')}`);
if (val('layout.gutter')) yaml.push(`  gutter: ${val('layout.gutter')}`);
const designFm = design.raw.split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
const designOut = `---\n${designFm}\n# GENERATED from design/tokens.json. Do not edit the values here.\n${yaml.join('\n')}\n---\n${clean(design.body).trimEnd()}\n${portalSection}`;

// ---------- outputs ----------
const out = new Map(); // relative path in dist -> content
const add = (rel, content) => out.set(rel, content);

add('DESIGN.md', designOut);
add('PRODUCT.md', clean(read(path.join(portalDir, 'PRODUCT.md'))));
add('design/tokens.json', JSON.stringify(tokens, null, 2) + '\n');
add('design/craft/anti-ai-slop.md', clean(read(P('core', 'craft', 'anti-ai-slop.md'))));
add('design/craft/accessibility.md', clean(read(P('core', 'craft', 'accessibility.md'))));

// ---------- brand brief (input, not shipped) ----------
// design-systems/<ds>/BRIEF.md (blueprint: blueprints/design-system/BRIEF.template.md). Optional file; when it exists,
// a "(required)" section that still holds {{...}} fields means the design system was built on guesses there.
{
  const briefFile = path.join(dsDir, 'BRIEF.md');
  if (fs.existsSync(briefFile)) {
    const brief = fs.readFileSync(briefFile, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
    for (const sec of brief.split(/^## /m).slice(1)) {
      const title = sec.split('\n')[0].trim();
      if (/\(required\)/i.test(title) && /\{\{[^}]+\}\}/.test(sec)) {
        warnings.push(`BRIEF.md: required section "${title.replace(/\s*\(required\)/i, '')}" still has unfilled fields; those values are assumptions`);
      }
    }
  }
}

// ---------- text contrast ----------
// Every `<x>-foreground` color is text on `<x>` (`foreground` on `background`); muted text and error text are also
// checked on the page and card backgrounds. A brand group with `<g>-background` (e.g. brand.color.light-*) is a
// band tone: its foreground, muted-foreground and destructive are checked on `<g>-background` and `<g>-card`.
// Colors with alpha are composited (background over the page background, text over its background).
// WCAG AA for body text: 4.5:1. Below it the build warns (--strict fails). Checked in every color mode.
const contrastChecks = [];
for (const [modeName, F] of [[modes.length ? defaultMode : null, flat], ...modes.map((m) => [m.name, m.flat])]) {
  const hex = (key) => {
    const v = F.get(key)?.$value;
    const m = typeof v === 'string' && v.trim().match(/^#([0-9a-f]{3,8})$/i);
    if (!m) return null;
    let h = m[1];
    if (h.length <= 4) h = [...h].map((c) => c + c).join('');
    const n = (i) => parseInt(h.slice(i, i + 2), 16);
    return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) / 255 : 1 };
  };
  const over = (top, under) => ({
    r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1,
  });
  const lum = (c) => {
    const ch = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
  };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const pairs = new Map(); // "fg|bg" -> [fgKey, bgKey, pageKey]
  const pair = (fg, bg, page = 'color.background') => { if (F.has(fg) && F.has(bg)) pairs.set(`${fg}|${bg}`, [fg, bg, page]); };
  const colorKeys = [...F.keys()].filter((k) => F.get(k).$type === 'color' || /^#/.test(String(F.get(k).$value)));
  for (const k of colorKeys.filter((k) => k.startsWith('color.'))) {
    const name = k.slice(6);
    if (name === 'foreground') pair(k, 'color.background');
    else if (name.endsWith('-foreground') && name !== 'muted-foreground') pair(k, `color.${name.slice(0, -11)}`);
  }
  for (const bg of ['color.background', 'color.card', 'color.muted']) pair('color.muted-foreground', bg);
  for (const bg of ['color.background', 'color.card']) pair('color.destructive', bg);
  const brandKeys = colorKeys.filter((k) => k.startsWith('brand.color.')).map((k) => k.slice(12));
  for (const b of brandKeys) {
    const g = b.replace(/-background$/, '');
    if (b.endsWith('-background')) {
      const page = `brand.color.${b}`;
      for (const fg of ['foreground', 'muted-foreground', 'destructive']) for (const bg of ['background', 'card']) pair(`brand.color.${g}-${fg}`, `brand.color.${g}-${bg}`, page);
    } else if (/-(muted-)?foreground$/.test(b)) {
      const base = b.replace(/-(muted-)?foreground$/, '');
      if (!brandKeys.includes(`${base}-background`)) pair(`brand.color.${b}`, `brand.color.${base}`);
    }
  }
  for (const [fg, bg, page] of pairs.values()) {
    const [f, b, pg] = [hex(fg), hex(bg), hex(page) ?? { r: 255, g: 255, b: 255, a: 1 }];
    if (!f || !b) continue;
    const solidBg = b.a < 1 ? over(b, pg.a < 1 ? over(pg, { r: 255, g: 255, b: 255, a: 1 }) : pg) : b;
    const r = Math.round(ratio(f.a < 1 ? over(f, solidBg) : f, solidBg) * 100) / 100;
    contrastChecks.push({ ...(modeName ? { mode: modeName } : {}), text: fg, on: bg, ratio: r, pass: r >= 4.5 });
    if (r < 4.5) warnings.push(`contrast${modeName ? ` (${modeName} mode)` : ''}: ${fg} on ${bg} is ${r}:1 (needs 4.5:1 for text)`);
  }
}

// ---------- per-stack references ----------
// A design system or portal can ship references for several stacks (references/<stack>/).
// When a reference exists for another stack but not for this one, the build says so (no silent fallback):
// a warning on the console, in harness.json and as a note inside the skill, so the AI knows to build it from the spec.
const stem = (f) => f.replace(/\.[^.]+$/, '');
const missingFor = (refsRoot) => {
  if (!fs.existsSync(refsRoot)) return [];
  const here = new Set(fs.existsSync(path.join(refsRoot, harness.stack)) ? fs.readdirSync(path.join(refsRoot, harness.stack)).map(stem) : []);
  const miss = new Map(); // stem -> [other stacks]
  for (const other of fs.readdirSync(refsRoot)) {
    if (other === harness.stack || !fs.statSync(path.join(refsRoot, other)).isDirectory()) continue;
    for (const f of fs.readdirSync(path.join(refsRoot, other))) {
      if (here.has(stem(f))) continue;
      // A file marked `stack-only` in its first lines has no counterpart in other stacks (e.g. a stylesheet layer).
      if (/stack-only/i.test(read(path.join(refsRoot, other, f)).slice(0, 400))) continue;
      miss.set(stem(f), [...new Set([...(miss.get(stem(f)) ?? []), other])]);
    }
  }
  return [...miss].map(([name, stacks]) => ({ name, stacks, where: path.relative(ROOT, refsRoot).split(path.sep).join('/') }));
};
const missingNote = (miss) =>
  miss.length
    ? `\n## Missing references for this stack\n\n> The build found no \`${harness.stack}\` version of the items below. Build them from the specs (DESIGN.md, RULES.md, the stack skill) with the stack skill's components table; do not copy the other stack's code.\n\n${miss.map((m) => `- \`${m.name}\`: exists for ${m.stacks.map((x) => `\`${x}\``).join(', ')} in \`${m.where}/\``).join('\n')}\n`
    : '';
const warnMissing = (miss, what) => {
  for (const m of miss) warnings.push(`${what}: no ${harness.stack} reference for "${m.name}" (exists for ${m.stacks.join(', ')} in ${m.where}/)`);
};

const skills = []; // [name, description]
const addSkill = (mdFile, extrasDirs = [], note = '') => {
  const txt = read(mdFile).trimEnd() + '\n' + note;
  const { data } = frontmatter(txt);
  if (!data.name || !data.description) errors.push(`skill without name/description: ${path.relative(ROOT, mdFile)}`);
  add(`.agents/skills/${data.name}/SKILL.md`, clean(txt));
  // later folders win on the same file name (core -> design system -> portal)
  for (const dir of extrasDirs) {
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) add(`.agents/skills/${data.name}/references/${f}`, read(path.join(dir, f)));
  }
  skills.push([data.name, data.description]);
};
// component references for this stack: core stack folder, then the design system, then the portal
// a component counts as covered if the design system OR the portal has it for this stack
const covered = new Set([dsDir, portalDir].flatMap((d) => {
  const f = path.join(d, 'references', harness.stack);
  return fs.existsSync(f) ? fs.readdirSync(f).filter((x) => !/stack-only/i.test(read(path.join(f, x)).slice(0, 400))).map(stem) : [];
}));
const componentGaps = [path.join(dsDir, 'references'), path.join(portalDir, 'references')]
  .flatMap(missingFor)
  .filter((m, i, all) => !covered.has(m.name) && all.findIndex((n) => n.name === m.name) === i);
warnMissing(componentGaps, 'component');
addSkill(path.join(stackDir, 'STACK.md'), [path.join(stackDir, 'references'), ...lookup('references', harness.stack).slice(0, 2).reverse()], missingNote(componentGaps));
// assets: logo, fonts, icon library (design-systems/<ds>/assets.json + portal override)
const copies = new Map(); // relative path in dist -> source file (binary-safe copy)
const assets = buildAssets({ dsDir, portalDir, root: ROOT, flat, brandStatus: design.data.status ?? 'official', stack: harness.stack });
errors.push(...assets.errors);
warnings.push(...assets.warnings);
for (const [r, c] of assets.texts) add(r, c);
for (const [r, src] of assets.files) copies.set(r, src);

// ---------- self-contained shells ----------
// Every skeleton ships as one HTML file that works by itself (brand slot filled, CSS compiled in, logo and
// self-hosted fonts embedded), whatever the harness stack: shells/<skeleton>.html. React harnesses get the same
// shell wrapped in a generated component. Source: the skeleton's html-tailwind reference (see scripts/shell.mjs).
const shells = {};
{
  const css = themeCss(flat, modeOpts);
  const cssDirs = [dsDir, portalDir].map((d) => path.join(d, 'references', 'html-tailwind'));
  for (const [s, dir] of skeletonDirs) {
    const r = await buildShell({
      id: s, dir, cssDirs, themeCss: css, assets: assets.shell, assetFiles: assets.files,
      brandName: design.data.name ?? harness.design_system, portalName, root: ROOT,
    });
    // an html-tailwind harness already warns about the missing shell reference below
    warnings.push(...r.warnings.filter((w) => !(harness.stack === 'html-tailwind' && !r.source)));
    if (!r.html) { shells[s] = null; continue; }
    add(`shells/${s}.html`, r.html);
    const component = (r.tsx?.match(/export function (\w+)/) ?? [])[1];
    shells[s] = { file: `shells/${s}.html`, source: r.source, css: r.compiled ? 'compiled' : 'tailwind-cdn', tsx: r.tsx, component };
  }
}

for (const [s, dir] of skeletonDirs) {
  const refs = path.join(dir, 'references');
  const sh = shells[s];
  if (harness.stack !== 'html-tailwind' && sh?.tsx) {
    // React (or any non-HTML stack): the shell component is generated from the HTML, never hand-written
    addSkill(path.join(dir, 'SKELETON.md'));
    add(`.agents/skills/skeleton-${s}/references/${s}.tsx`, sh.tsx);
  } else {
    let miss = missingFor(refs);
    if (!fs.existsSync(path.join(refs, harness.stack)) && !miss.length) {
      miss = [{ name: `${s} shell`, stacks: ['none'], where: path.relative(ROOT, refs).split(path.sep).join('/') }];
    }
    warnMissing(miss, `skeleton "${s}"`);
    addSkill(path.join(dir, 'SKELETON.md'), [path.join(refs, harness.stack)], missingNote(miss));
  }
  const name = skills.at(-1)[0];
  if (name !== `skeleton-${s}`) errors.push(`${path.relative(ROOT, dir)}/SKELETON.md: name must be "skeleton-${s}"`);
  if (!sh) continue;
  const skill = `.agents/skills/skeleton-${s}/SKILL.md`;
  const usage = harness.stack === 'html-tailwind'
    ? `\`shells/${s}.html\` (at the project root) is this shell already built for this brand: brand slot filled, CSS compiled in, logo and self-hosted fonts embedded. It opens and works by itself, with no theme script, no Tailwind and no other file. Use it whenever the shell is needed outside this project's pages (a static mock, a preview, a CMS or another project, a hand-off). Pages of this harness still start from the reference in \`references/\` (it loads the theme and Tailwind, so any class works inside the slot).`
    : sh.tsx
      ? `\`references/${s}.tsx\` is this shell as a ready React component, **generated** from the HTML shell: copy it unchanged to \`@/components/layout/${s}.tsx\` and render every page inside it (\`<${sh.component} activeHref="/current-path">…</${sh.component}>\`). Do not rewrite it, convert it or restyle it: it carries its own CSS, logo and fonts and renders exactly like \`shells/${s}.html\` (at the project root), the same shell as plain HTML for anything outside the app.`
      : `\`shells/${s}.html\` (at the project root) is the same shell as plain HTML for anything outside the app.`;
  out.set(skill, `${out.get(skill).trimEnd()}\n\n## Ready-made shell\n\n${usage} Never redraw the header, navigation or footer; write the page only inside \`<main id="content">\`.\n`);
}
const templateSkeleton = {};
for (const [t, dir] of templateDirs) {
  const wanted = frontmatter(read(path.join(dir, 'TEMPLATE.md'))).data.skeleton || defaultSkeleton;
  if (wanted && !skeletonDirs.some(([s]) => s === wanted)) errors.push(`template "${t}" uses skeleton "${wanted}", which is not in the harness "skeletons" list`);
  templateSkeleton[t] = wanted ?? null;
  addSkill(path.join(dir, 'TEMPLATE.md'));
}

// ---------- component guidelines ----------
// core/components/<id> -> design-systems/<ds>/components/<id> -> portals/<portal>/components/<id>,
// joined into one guideline per component (the later layer wins on conflict). `extends: <core id>` pulls
// in that core baseline. Shipped as the `components` skill: <id>.md files + an index.
const compRoots = [
  ['core', P('core', 'components')],
  ['design system', path.join(dsDir, 'components')],
  ['portal', path.join(portalDir, 'components')],
];
const compIds = new Set();
for (const [, r] of compRoots) {
  if (!fs.existsSync(r)) continue;
  for (const d of fs.readdirSync(r)) if (fs.existsSync(path.join(r, d, 'COMPONENT.md'))) compIds.add(d);
}
const stripH1 = (b) => clean(b).replace(/^\s*(<!--[\s\S]*?-->\s*)+/, '').replace(/^# .*\n/m, '').trim();
const demote = (b) => b.replace(/^(#{2,5}) /gm, '#$1 ');
const stackSkillDir = `.agents/skills/stack-${harness.stack}/references/`;
const guidelineRows = [];
for (const cid of [...compIds].sort()) {
  const layers = compRoots
    .map(([label, r]) => [label, path.join(r, cid, 'COMPONENT.md')])
    .filter(([, f]) => fs.existsSync(f))
    .map(([label, f]) => [label, f, frontmatter(read(f))]);
  const top = layers.at(-1)[2];
  if (!top.data.description) errors.push(`${path.relative(ROOT, layers.at(-1)[1])}: missing description`);
  const ext = layers.map(([, , fm]) => fm.data.extends).filter(Boolean).at(-1);
  const extFile = ext ? P('core', 'components', ext, 'COMPONENT.md') : null;
  if (ext && !fs.existsSync(extFile)) errors.push(`component "${cid}" extends "${ext}", which is not in core/components`);
  const title = (read(layers.at(-1)[1]).match(/^# Component:\s*(.+)$/m) ?? [])[1] ?? cid;
  const parts = [];
  if (extFile && fs.existsSync(extFile)) parts.push(['core baseline: ' + ext, frontmatter(read(extFile)).body]);
  for (const [label, , fm] of layers) parts.push([label, fm.body]);
  let body;
  if (parts.length === 1) body = stripH1(parts[0][1]);
  else {
    const names = { 'design system': `Design system rules (${design.data.name ?? harness.design_system})`, portal: `Portal rules (${portalName})` };
    body = `> Layers, from general to specific: ${parts.map(([l]) => l).join(' → ')}. On conflict the later section wins.\n\n` +
      parts.map(([label, b], i) => (i === 0 ? stripH1(b) : `## ${names[label] ?? label}\n\n${demote(stripH1(b))}`)).join('\n\n');
  }
  const refStem = layers.map(([, , fm]) => fm.data.reference).filter(Boolean).at(-1);
  const refFiles = refStem ? [...out.keys()].filter((k) => k.startsWith(stackSkillDir) && stem(path.basename(k)) === refStem).map((k) => path.basename(k)) : [];
  if (refStem && !refFiles.length) warnings.push(`component guideline "${cid}": no ${harness.stack} reference named "${refStem}"`);
  const refLine = refFiles.length ? `\n\n## Reference code\n\n${refFiles.map((f) => `- \`../stack-${harness.stack}/references/${f}\``).join('\n')} (the guideline wins if they disagree)\n` : '\n';
  add(`.agents/skills/components/${cid}.md`, `# Component: ${title}\n\n${body}${refLine}`);
  guidelineRows.push(`| \`${cid}\` | \`${cid}.md\` | ${top.data.description} | ${refFiles.map((f) => `\`${f}\``).join(', ') || '—'} |`);
}
// references in the design system or portal (this stack) that have no guideline: reported, not an error yet
const componentsWithoutGuidelines = [...new Set([dsDir, portalDir].flatMap((d) => {
  const f = path.join(d, 'references', harness.stack);
  return fs.existsSync(f) ? fs.readdirSync(f).filter((x) => !/stack-only/i.test(read(path.join(f, x)).slice(0, 400))).map(stem) : [];
}))].filter((s) => ![...compIds].some((cid) => cid === s || out.get(`.agents/skills/components/${cid}.md`)?.includes(`/references/${s}.`)));
if (guidelineRows.length) {
  const desc = 'Usage guidelines for the components of this harness (when to use, variants, states, content, accessibility). Read the guideline of a component before using, building or changing it.';
  add('.agents/skills/components/SKILL.md', `---\nname: components\ndescription: ${desc}\n---\n\n# Components\n\nBefore using, building or changing a component, read its guideline in this folder. The guideline says **how and when** to use it; the stack skill's \`references/\` show the code. If code and guideline disagree, the guideline wins. Components without a guideline follow DESIGN.md and the stack skill.\n\n| Component | Guideline | Use it for | Reference code |\n|---|---|---|---|\n${guidelineRows.join('\n')}\n`);
  skills.push(['components', desc]);
}

// ---------- UX topics ----------
// core/ux/<topic>.md -> design-systems/<ds>/ux/<topic>.md -> portals/<portal>/ux/<topic>.md, joined per topic
// (the later layer wins on conflict; a design system or portal may also add new topics).
// Shipped as the `ux` skill: an index (what each topic covers and when to read it) + one file per topic,
// so the AI loads only the topics that apply to what it builds.
const uxRoots = [
  ['core', P('core', 'ux')],
  ['design system', path.join(dsDir, 'ux')],
  ['portal', path.join(portalDir, 'ux')],
];
const uxIds = new Set();
for (const [, r] of uxRoots) {
  if (!fs.existsSync(r)) continue;
  for (const f of fs.readdirSync(r)) if (f.endsWith('.md') && f !== 'README.md') uxIds.add(f.slice(0, -3));
}
const uxRows = [];
for (const id of [...uxIds].sort()) {
  const layers = uxRoots
    .map(([label, r]) => [label, path.join(r, `${id}.md`)])
    .filter(([, f]) => fs.existsSync(f))
    .map(([label, f]) => [label, f, frontmatter(read(f))]);
  const meta = (k) => layers.map(([, , fm]) => fm.data[k]).filter(Boolean).at(-1);
  const title = meta('title') ?? id;
  if (!meta('description') || !meta('read_when')) errors.push(`${path.relative(ROOT, layers.at(-1)[1])}: UX topic needs description and read_when`);
  const names = { 'design system': `Design system rules (${design.data.name ?? harness.design_system})`, portal: `Portal rules (${portalName})` };
  const body = layers.length === 1
    ? stripH1(layers[0][2].body)
    : `> Layers, from general to specific: ${layers.map(([l]) => l).join(' → ')}. On conflict the later section wins.\n\n` +
      layers.map(([label, , fm], i) => (i === 0 ? stripH1(fm.body) : `## ${names[label] ?? label}\n\n${demote(stripH1(fm.body))}`)).join('\n\n');
  add(`.agents/skills/ux/${id}.md`, `# UX: ${title}\n\n${body}\n`);
  uxRows.push(`| \`${id}.md\` | ${meta('description')} | ${meta('read_when')} | ${layers.map(([l]) => l).join(' + ')} |`);
}
if (uxRows.length) {
  const desc = `UX rules by topic (${[...uxIds].sort().join(', ')}). Read the topics that apply before designing a page, a flow or a component the harness does not cover yet.`;
  add('.agents/skills/ux/SKILL.md', `---\nname: ux\ndescription: ${desc}\n---\n\n# UX\n\nHow pages and components should **behave**: tasks, states, feedback, flows. The brand's look is in DESIGN.md; these rules are about use. Read the index, then open **only** the topics whose "Read when" matches what you are building. When you build something new (a component or flow with no guideline or template), read \`hierarchy.md\` first and every topic it touches.\n\nOn conflict: DESIGN.md, the template and component guidelines win over these topics; design-system and portal sections inside a topic win over the core text above them.\n\n| Topic | Covers | Read when | Layers |\n|---|---|---|---|\n${uxRows.join('\n')}\n`);
  skills.push(['ux', desc]);
}

addSkill(P('core', 'craft', 'review.md'));

skills.push(['assets', "The brand's logo, fonts and icon library and how to use them in this stack. Read it before placing a logo, loading a font or using an icon."]);


// files generated by the stack (e.g. CSS from tokens)
const stackFiles = [];
const generator = path.join(stackDir, 'generator.mjs');
if (fs.existsSync(generator)) {
  const { generate } = await import(pathToFileURL(generator).href);
  for (const { path: p, content } of generate(flat, modeOpts)) {
    add(p, content);
    stackFiles.push(p);
  }
}

// AGENTS.md
const stackName = (read(path.join(stackDir, 'STACK.md')).match(/^# Stack:\s*(.+)$/m) ?? [])[1] ?? harness.stack;
const notice = design.data.status === 'approximate'
  ? '> **Warning:** this brand identity is **approximated, for internal testing only**. Do not use it in production and do not copy real logos, fonts or images of the brand.'
  : '';
const shellStep = (sh) => {
  if (!sh) return '';
  if (harness.stack !== 'html-tailwind' && sh.tsx) return ` Its React component is generated from the HTML shell: copy it unchanged, never rewrite or convert it. The same shell as self-contained HTML is at \`${sh.file}\`.`;
  return ` A self-contained HTML copy, ready to use anywhere, is at \`${sh.file}\`.`;
};
const vars = {
  CASE_NAME: harness.name,
  BRAND_NAME: design.data.name ?? harness.design_system,
  PORTAL_NAME: portalName,
  STACK_ID: harness.stack,
  STACK_NAME: stackName,
  STATUS_NOTICE: notice,
  SKILL_LIST: skills.map(([n, d]) => `- \`${n}\` (\`.agents/skills/${n}/SKILL.md\`): ${d}`).join('\n'),
  SKELETON_STEP: defaultSkeleton
    ? `6. Skill \`skeleton-${defaultSkeleton}\`: the portal shell (header, navigation, footer). Every page renders inside its content slot.${skeletonDirs.length > 1 ? ' A template may name another skeleton in its `skeleton:` field.' : ''}${shellStep(shells[defaultSkeleton])}`
    : '',
  SKELETON_RULE: defaultSkeleton
    ? '- Wrap every page in the skeleton shell, used exactly as the skill ships it. Never draw, rewrite or convert your own header, navigation, sidebar or footer.'
    : '',
  MODES_RULE: modes.length
    ? `- Color modes: ${[defaultMode, ...modes.map((m) => m.name)].map((m) => `\`${m}\``).join(', ')} (default \`${defaultMode}\`). Pages use the same tokens in every mode; the values switch with \`class="<mode>"\` or \`data-mode="<mode>"\` on \`<html>\`${modeCfg['follow-system'] ? ' (with no class, the system preference picks the mode)' : ''}. Never write mode-specific colors or \`${modes[0].name}:\` color utilities; check every page in every mode.`
    : '',
  STACK_FILES: [
    ...stackFiles.map((c) => `| \`${c}\` | Generated by the stack from the tokens. Do not edit. |`),
    ...(out.has('design/fonts.css') ? ['| `design/fonts.css` | Generated from assets.json (self-hosted fonts). Do not edit. |'] : []),
    ...Object.values(shells).filter(Boolean).map((sh) => `| \`${sh.file}\` | Self-contained HTML shell (brand, CSS, logo and fonts built in). Do not edit: copy it. |`),
  ].join('\n'),
};
let agents = read(P('core', 'output', 'AGENTS.template.md'));
agents = agents.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (k in vars ? vars[k] : m));
add('AGENTS.md', clean(agents));

// bridges
const bridges = { claude: ['CLAUDE.md', 'CLAUDE.md'], gemini: ['GEMINI.md', 'GEMINI.md'], cursor: ['harness.mdc', '.cursor/rules/harness.mdc'] };
for (const b of harness.bridges ?? []) {
  if (!bridges[b]) { errors.push(`unknown bridge: ${b}`); continue; }
  add(bridges[b][1], read(P('core', 'output', 'bridges', bridges[b][0])));
}

// manifest
add('harness.json', JSON.stringify({
  harness: harness.id, version: harness.version, contract: contract.version,
  design_system: harness.design_system, portal: harness.portal, stack: harness.stack,
  skeletons: Object.fromEntries(skeletonDirs.map(([s, d]) => [s, path.relative(ROOT, d).split(path.sep).join('/')])),
  default_skeleton: defaultSkeleton ?? null,
  shells: Object.fromEntries(Object.entries(shells).map(([k, v]) => [k, v && { file: v.file, source: v.source, css: v.css, react_component: v.tsx ? `.agents/skills/skeleton-${k}/references/${k}.tsx` : null }])),
  template_skeletons: templateSkeleton,
  components: [...compIds].sort(),
  ux_topics: [...uxIds].sort(),
  components_without_guidelines: componentsWithoutGuidelines,
  modes: modes.length ? { default: defaultMode, others: modes.map((m) => m.name), follow_system: !!modeCfg['follow-system'] } : null,
  contrast: contrastChecks,
  templates: Object.fromEntries(templateDirs.map(([t, d]) => [t, path.relative(ROOT, d).split(path.sep).join('/')])),
  brand_status: design.data.status ?? 'official',
  warnings,
  assets: assets.summary,
  files: [...out.keys(), ...copies.keys()].sort(),
}, null, 2) + '\n');

// ---------- final validation ----------
for (const [rel, content] of out) {
  if (rel.endsWith('.tsx')) continue; // reference code may contain JSX {{ }}
  const left = content.match(PLACEHOLDER);
  if (left) errors.push(`${rel}: unfilled fields ${[...new Set(left)].join(', ')}`);
}
const agentsLines = out.get('AGENTS.md').split('\n').length;
if (agentsLines > 150) errors.push(`AGENTS.md has ${agentsLines} lines (limit 150)`);
const designLines = designOut.split('\n').length;
if (designLines > 200) errors.push(`DESIGN.md has ${designLines} lines (target ~150 + frontmatter)`);

if (STRICT) errors.push(...warnings.map((w) => `(strict) ${w}`));
if (errors.length) {
  console.error(`Build of "${id}" failed:\n- ${errors.join('\n- ')}`);
  process.exit(1);
}

const target = P('dist', id);
fs.rmSync(target, { recursive: true, force: true });
for (const [rel, content] of out) {
  const f = path.join(target, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, content);
}
for (const [rel, src] of copies) {
  const f = path.join(target, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.copyFileSync(src, f);
}
console.log(`OK: dist/${id}/ with ${out.size + copies.size} files${warnings.length ? `, ${warnings.length} warning(s)` : ''}`);
for (const w of warnings) console.log(`WARN: ${w}`);
if (componentsWithoutGuidelines.length) console.log(`INFO: components with reference code but no guideline: ${componentsWithoutGuidelines.join(', ')}`);
for (const rel of [...out.keys(), ...copies.keys()].sort()) console.log(`  ${rel}`);
