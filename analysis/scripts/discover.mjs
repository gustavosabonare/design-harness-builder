#!/usr/bin/env node
// Step 2 (automatic part): looks for the references a design system can be read from, besides the pages themselves.
// Reads  design-systems/<ds>/_extraction/intake.json (brand name, home and pages)
// Writes design-systems/<ds>/_extraction/sources.json  every reference found, probed or still to search, with a status
//        design-systems/<ds>/_extraction/sources.md    the same, readable
// Usage: node analysis/scripts/discover.mjs <ds> [--offline] [--no-npm] [--no-probe] [--timeout=8000]
//   --offline   only read local (file://) pages; no network at all
//   --no-npm    skip the npm registry search
//   --no-probe  skip the well-known paths and subdomains (design system, storybook, brand, press)
// Plain Node 20+ (global fetch), no dependencies. Re-running keeps what a person or the agent wrote in sources.json
// (status, notes, use, the web search results). Every rule is in analysis/RULES.md ("discover").
// It only reads this brand's own pages and public registries: never another folder in design-systems/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { args, dsId, exDir, needIntake, readJSON, writeJSON, writeFile, today, ROOT } from './lib/common.mjs';
import { detectModes, describeModes } from './lib/modes.mjs';

const { pos, opt } = args();
const ds = dsId(pos, 'discover.mjs');
const intake = needIntake(ds);
const TIMEOUT = Number(opt.timeout) || 8000;
const offline = !!opt.offline;
const UA = 'Mozilla/5.0 (compatible; design-harness-analysis/1.0)';

// ---------- fetch helpers ----------
const get = async (url, { max = 3_000_000, method = 'GET' } = {}) => {
  if (url.startsWith('file:')) {
    try { return { ok: true, status: 200, url, text: fs.readFileSync(fileURLToPath(url), 'utf8').slice(0, max) }; }
    catch { return { ok: false, status: 404, url, text: '' }; }
  }
  if (offline) return { ok: false, status: 0, url, text: '', skipped: true };
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), TIMEOUT);
  try {
    const r = await fetch(url, { method, redirect: 'follow', signal: ctl.signal, headers: { 'user-agent': UA, accept: '*/*' } });
    const text = method === 'GET' ? (await r.text()).slice(0, max) : '';
    return { ok: r.ok, status: r.status, url: r.url || url, text, type: r.headers.get('content-type') || '' };
  } catch (e) {
    return { ok: false, status: 0, url, text: '', error: e.name === 'AbortError' ? 'timeout' : e.message };
  } finally { clearTimeout(t); }
};
const abs = (href, base) => { try { return new URL(href, base).href; } catch { return null; } };
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([a-zA-Z:-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g)].map((m) => [m[1].toLowerCase(), m[3] ?? m[4] ?? m[5]]));
const strip = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

// ---------- fingerprints (no brand names: frameworks and services only) ----------
const FRAMEWORKS = [
  { id: 'tailwind', label: 'Tailwind CSS', css: /--tw-[a-z]/, html: /class="[^"]*\b(?:flex|grid) [^"]*\b(?:px|py|mt|mb|gap|text)-\d/ },
  { id: 'bootstrap', label: 'Bootstrap', css: /--bs-[a-z]/, html: /class="[^"]*\b(?:btn btn-|col-(?:sm|md|lg)-\d|navbar-expand)/ },
  { id: 'mui', label: 'Material UI (MUI)', css: /--mui-|\.Mui[A-Z]/, html: /class="[^"]*\bMui[A-Z]/ },
  { id: 'material-web', label: 'Material 3 / Material Web', css: /--md-sys-|--mdc-/, html: /<md-[a-z-]+|class="[^"]*\bmdc-/ },
  { id: 'chakra', label: 'Chakra UI', css: /--chakra-/, html: /class="[^"]*\bchakra-/ },
  { id: 'antd', label: 'Ant Design', css: /\.ant-btn|--ant-/, html: /class="[^"]*\bant-(?:btn|layout|menu)/ },
  { id: 'radix', label: 'Radix UI / Radix Themes (shadcn/ui is built on it)', css: /--radix-|\.radix-themes/, html: /data-radix-|data-state="(?:open|closed)"/ },
  { id: 'carbon', label: 'IBM Carbon', css: /--cds-/, html: /class="[^"]*\bcds--/ },
  { id: 'spectrum', label: 'Adobe Spectrum', css: /--spectrum-/, html: /class="[^"]*\bspectrum-/ },
  { id: 'polaris', label: 'Shopify Polaris', css: /--p-color-|--p-space-/, html: /class="[^"]*\bPolaris-/ },
  { id: 'fluent', label: 'Microsoft Fluent', css: /--colorNeutral|--fontFamilyBase/, html: /class="[^"]*\bfui-/ },
  { id: 'vuetify', label: 'Vuetify', css: /--v-theme-/, html: /class="[^"]*\bv-btn/ },
  { id: 'quasar', label: 'Quasar', css: /--q-primary/, html: /class="[^"]*\bq-btn/ },
  { id: 'bulma', label: 'Bulma', css: /--bulma-/, html: /class="[^"]*\bbutton is-primary/ },
  { id: 'foundation', label: 'Foundation', css: /\.callout\.primary/, html: /class="[^"]*\b(?:top-bar|callout) / },
];
const PLATFORMS = [
  { id: 'nextjs', label: 'Next.js', re: /__NEXT_DATA__|\/_next\/static\// },
  { id: 'nuxt', label: 'Nuxt', re: /__NUXT__|\/_nuxt\// },
  { id: 'gatsby', label: 'Gatsby', re: /___gatsby/ },
  { id: 'angular', label: 'Angular', re: /ng-version=|_ngcontent-/ },
  { id: 'wordpress', label: 'WordPress', re: /wp-content\/|wp-includes\// },
  { id: 'aem', label: 'Adobe Experience Manager', re: /\/etc\.clientlibs\/|\/content\/dam\// },
  { id: 'sitecore', label: 'Sitecore', re: /\/-\/media\/|sitecore/i },
  { id: 'webflow', label: 'Webflow', re: /webflow\.(?:com|io)|data-wf-page/ },
  { id: 'shopify', label: 'Shopify', re: /cdn\.shopify\.com/ },
  { id: 'vtex', label: 'VTEX', re: /vtex(?:assets|commercestable|io)?\.com/ },
  { id: 'web-components', label: 'Custom web components (a component library of its own)', re: /<([a-z]+-[a-z-]+)[\s>]/ },
];
const FONT_SERVICES = [
  { id: 'google-fonts', label: 'Google Fonts (open)', re: /fonts\.googleapis\.com|fonts\.gstatic\.com/ },
  { id: 'bunny-fonts', label: 'Bunny Fonts (open)', re: /fonts\.bunny\.net/ },
  { id: 'adobe-fonts', label: 'Adobe Fonts / Typekit (licensed)', re: /use\.typekit\.net|p\.typekit\.net/ },
  { id: 'fonts-com', label: 'Monotype fonts.com (licensed)', re: /fast\.fonts\.net|fonts\.com/ },
  { id: 'hoefler', label: 'Hoefler&Co cloud.typography (licensed)', re: /cloud\.typography\.com/ },
  { id: 'self-hosted', label: 'Self-hosted font files (check the license)', re: /\.woff2?\b/ },
];
// link text or href that points to a reference worth opening
const LINK_KINDS = [
  { kind: 'design-system', re: /design[\s-]?system|styleguide|style[\s-]guide|pattern[\s-]library|component[\s-]library|ui[\s-]kit|zeroheight|supernova\.io/i },
  { kind: 'storybook', re: /storybook|chromatic\.com/i },
  { kind: 'figma', re: /figma\.com/i },
  { kind: 'brand-guide', re: /brand[\s-]?(?:guide|guidelines|book|center|centre|portal|assets)|identidade[\s-]visual|manual[\s-]da[\s-]marca|marca\b|logo(?:s|tipo)?\b/i },
  { kind: 'press-kit', re: /press[\s-]?(?:kit|room|center|centre)|media[\s-]?(?:kit|center|centre)|newsroom|imprensa|sala[\s-]de[\s-]imprensa/i },
  { kind: 'code', re: /github\.com|gitlab\.com|npmjs\.com/i },
];
const PROBE_PATHS = ['/design-system', '/designsystem', '/design', '/styleguide', '/style-guide', '/storybook', '/brand', '/brand-guidelines', '/press', '/imprensa', '/media-kit'];
const PROBE_SUBDOMAINS = ['design', 'designsystem', 'ds', 'storybook', 'brand', 'styleguide'];

// ---------- previous run (keep human and agent edits) ----------
const outFile = exDir(ds, 'sources.json');
const prev = fs.existsSync(outFile) ? readJSON(outFile) : null;
const prevRef = new Map((prev?.references || []).map((r) => [r.url, r]));
const prevSearch = new Map((prev?.web_searches || []).map((s) => [s.query, s]));

const references = [];
const addRef = (r) => {
  const old = prevRef.get(r.url);
  const i = references.findIndex((x) => x.url === r.url);
  const merged = { status: 'todo', trust: null, use: [], notes: '', ...r, ...(old ? { status: old.status, use: old.use, notes: old.notes, trust: old.trust ?? r.trust } : {}) };
  if (i >= 0) { references[i].how_found = [...new Set([...[].concat(references[i].how_found), ...[].concat(r.how_found)])]; return; }
  references.push({ ...merged, how_found: [].concat(r.how_found) });
};

// ---------- 1. read the pages ----------
const site = { pages: [], stylesheets: [], cssVars: { total: 0, prefixes: [] }, frameworks: [], platforms: [], fonts: [], meta: {} };
const varNames = new Map();
const cssBodies = [];
const htmlBodies = [];
const home = intake.source;
const origin = (() => { try { return new URL(home); } catch { return null; } })();

for (const pg of intake.pages) {
  const r = await get(pg.url);
  site.pages.push({ url: pg.url, status: r.skipped ? 'skipped (offline)' : r.ok ? 'read' : `failed (${r.error || r.status})` });
  if (!r.ok) continue;
  const html = r.text;
  htmlBodies.push(html);
  if (pg.url === home) {
    const meta = (name) => [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => attrs(m[0])).find((a) => (a.name || a.property || '').toLowerCase() === name)?.content;
    site.meta = { title: strip(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || ''), generator: meta('generator') || null, themeColor: meta('theme-color') || null, lang: html.match(/<html\b[^>]*\blang="([^"]+)"/i)?.[1] || null };
  }
  // stylesheets and inline styles
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const a = attrs(m[0]);
    if (!/stylesheet/i.test(a.rel || '') && !/\.css(\?|$)/.test(a.href || '')) continue;
    const u = abs(a.href, r.url);
    if (u && !site.stylesheets.some((s) => s.url === u)) site.stylesheets.push({ url: u, from: pg.url });
  }
  for (const m of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) cssBodies.push(m[1]);
  // links that look like references
  for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const a = attrs(`<a ${m[1]}>`);
    const href = abs(a.href || '', r.url);
    if (!href || !/^https?:/.test(href)) continue;
    const text = strip(m[2]).slice(0, 80);
    for (const k of LINK_KINDS) if (k.re.test(text) || k.re.test(href)) { addRef({ kind: k.kind, url: href, title: text || null, how_found: `link on ${pg.slug}` }); break; }
  }
}

// ---------- 2. read the stylesheets (first 12, 3 MB each) ----------
for (const s of site.stylesheets.slice(0, 12)) {
  const r = await get(s.url);
  s.status = r.skipped ? 'skipped (offline)' : r.ok ? `read (${Math.round(r.text.length / 1024)} KB)` : `failed (${r.error || r.status})`;
  if (r.ok) cssBodies.push(r.text);
}
const css = cssBodies.join('\n');
const html = htmlBodies.join('\n');
for (const m of css.matchAll(/(--[A-Za-z0-9_-]+)\s*:/g)) varNames.set(m[1], (varNames.get(m[1]) || 0) + 1);
site.cssVars.total = varNames.size;
site.modes = detectModes(css); // color modes the site's CSS declares (.dark, [data-theme], prefers-color-scheme)
{
  // the prefix a brand uses for its own tokens: first segment(s) shared by many variables
  const pre = new Map();
  for (const name of varNames.keys()) {
    const parts = name.slice(2).split(/[-_]/).filter(Boolean);
    if (parts.length < 2) continue;
    for (const k of [parts[0], parts.slice(0, 2).join('-')]) pre.set(k, (pre.get(k) || 0) + 1);
  }
  const roleWords = /^(color|colors|font|fonts|space|spacing|size|radius|shadow|line|text|bg|border|z|transition|duration|ease|breakpoint|grid|gap|primary|secondary|neutral|gray|grey)$/i;
  site.cssVars.prefixes = [...pre].filter(([, n]) => n >= 8).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([prefix, count]) => ({ prefix: `--${prefix}-`, count, looksLikeTokens: !roleWords.test(prefix.split('-')[0]) || /color|space|font|radius/.test(prefix) }));
  site.cssVars.sample = [...varNames.keys()].filter((n) => /color|font|space|radius|shadow|size/i.test(n)).slice(0, 15);
}
for (const f of FRAMEWORKS) {
  const ev = [f.css.test(css) && 'stylesheets', f.html.test(html) && 'markup'].filter(Boolean);
  if (ev.length) site.frameworks.push({ id: f.id, label: f.label, evidence: ev.join(' + ') });
}
for (const p of PLATFORMS) {
  const m = html.match(p.re);
  if (!m) continue;
  if (p.id === 'web-components') {
    const tags = [...new Set([...html.matchAll(/<([a-z][a-z0-9]*-[a-z0-9-]+)[\s>]/g)].map((x) => x[1]))].filter((t) => !/^(?:svg|font-face|annotation-xml|color-profile|missing-glyph)/.test(t));
    if (tags.length >= 2) {
      site.platforms.push({ id: p.id, label: p.label, evidence: tags.slice(0, 8).join(', ') });
      // the prefix most custom elements share is usually the name of the brand's component library
      const pre = new Map();
      for (const t of tags) pre.set(t.split('-')[0], (pre.get(t.split('-')[0]) || 0) + 1);
      site.componentPrefixes = [...pre].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([prefix, count]) => ({ prefix, count }));
    }
    continue;
  }
  site.platforms.push({ id: p.id, label: p.label, evidence: m[0].slice(0, 60) });
}
if (site.meta.generator) site.platforms.push({ id: 'generator', label: `meta generator: ${site.meta.generator}`, evidence: '<meta name="generator">' });
for (const f of FONT_SERVICES) if (f.re.test(html) || f.re.test(css)) site.fonts.push({ id: f.id, label: f.label });
{
  const fams = new Map();
  for (const m of css.matchAll(/@font-face\s*{[^}]*?font-family\s*:\s*["']?([^;"'}]+)/gi)) fams.set(m[1].trim(), (fams.get(m[1].trim()) || 0) + 1);
  site.fontFaces = [...fams.keys()].slice(0, 12);
}
// a token package or design system served from the brand's own CDN shows up as a stylesheet or script path
for (const m of html.matchAll(/(?:src|href)="([^"]*(?:design-?system|tokens?|ds-core|@[a-z0-9-]+\/(?:tokens|design|ui|components))[^"]*)"/gi)) {
  const u = abs(m[1], home);
  if (u) addRef({ kind: 'code', url: u, title: 'asset path names a design system or tokens', how_found: 'asset path on a captured page' });
}

// ---------- 3. probe well-known places ----------
if (!opt['no-probe'] && origin && /^https?:$/.test(origin.protocol) && !offline) {
  const base = origin.hostname.replace(/^www\./, '');
  const urls = [...PROBE_PATHS.map((p) => `${origin.origin}${p}`), ...PROBE_SUBDOMAINS.map((s) => `https://${s}.${base}/`)];
  const results = await Promise.all(urls.map(async (u) => ({ u, r: await get(u, { max: 200_000 }) })));
  for (const { u, r } of results) {
    if (!r.ok) continue;
    const title = strip(r.text.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').slice(0, 80);
    // a path that just redirects to the home or returns the same page as the home is not a reference
    if (r.url.replace(/\/$/, '') === home.replace(/\/$/, '') || (site.meta.title && title === site.meta.title)) continue;
    const kind = /storybook/i.test(u + title + r.text.slice(0, 5000)) ? 'storybook' : /press|imprensa|media/i.test(u) ? 'press-kit' : /brand/i.test(u) ? 'brand-guide' : 'design-system';
    addRef({ kind, url: r.url, title: title || null, how_found: `probe ${u} -> HTTP ${r.status}` });
  }
}

// ---------- 4. npm registry ----------
const slug = String(intake.name || ds).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const npm = { searched: false, queries: [], packages: [] };
if (!opt['no-npm'] && !offline) {
  const nameRe = (n) => new RegExp(`(^|[@/._-])${n.replace(/-/g, '[-_]?')}($|[/._-])`, 'i');
  const brandRes = [slug, ...(site.componentPrefixes || []).map((p) => p.prefix)].map(nameRe);
  const libs = (site.componentPrefixes || []).map((p) => p.prefix).filter((p) => p !== slug);
  for (const q of [`${slug} design tokens`, `${slug} design system`, `@${slug}`, ...libs.map((l) => `${l} design system`)]) {
    const r = await get(`https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(q)}&size=20`);
    npm.queries.push({ query: q, status: r.ok ? 'ok' : `failed (${r.error || r.status})` });
    if (!r.ok) continue;
    npm.searched = true;
    let data; try { data = JSON.parse(r.text); } catch { continue; }
    for (const o of data.objects || []) {
      const p = o.package;
      if (!brandRes.some((re) => re.test(p.name) || re.test(p.scope || ''))) continue; // the package must carry the brand (or its component library prefix) in its name or scope
      if (npm.packages.some((x) => x.name === p.name)) continue;
      const tokensLike = /(?:design[- ]?tokens?|tokens?|themes?|design[- ]system|ui[- ]kit|components?|web[- ]components?|styles?|css)/i.test(`${p.name.replace(/[@/_-]/g, ' ')} ${p.description || ''} ${(p.keywords || []).join(' ')}`);
      npm.packages.push({ name: p.name, version: p.version, description: (p.description || '').slice(0, 140), date: p.date?.slice(0, 10), publisher: p.publisher?.username || null, tokensLike });
    }
  }
  for (const p of npm.packages.filter((p) => p.tokensLike)) addRef({ kind: 'code', url: `https://www.npmjs.com/package/${p.name}`, title: `${p.name}@${p.version}: ${p.description}`, how_found: 'npm registry search' });
}
site.npm = npm;

// ---------- 5. trust ----------
// A: code the brand ships (its own token package, Storybook, the stylesheets of the live site) - values can be read
// B: official documents (design system site, brand guide, press kit, official Figma) - rules and intent; values may be stale
// C: anything else (third-party write-ups, community files, look-alike packages) - hints only, never a value source
for (const r of references) {
  if (r.trust) continue;
  let own = false;
  try { const h = new URL(r.url).hostname.replace(/^www\./, ''); own = origin && (h === origin.hostname.replace(/^www\./, '') || h.endsWith('.' + origin.hostname.replace(/^www\./, ''))); } catch {}
  r.trust = (r.kind === 'storybook' || r.kind === 'code') && own ? 'A' : r.how_found.includes('npm registry search') ? 'A?' : own ? 'B' : r.kind === 'figma' || r.kind === 'brand-guide' || r.kind === 'press-kit' ? 'B?' : 'C';
}

// ---------- 6. web searches the agent runs (status todo until done) ----------
const name = intake.name || ds;
const searches = [
  { query: `"${name}" design system`, purpose: 'public design system site or documentation (tokens, components, usage)' },
  { query: `"${name}" design tokens github OR npm`, purpose: 'published token or component packages' },
  { query: `"${name}" storybook`, purpose: 'a live component catalog' },
  { query: `"${name}" brand guidelines pdf OR "brand book" OR "manual da marca"`, purpose: 'official brand guide (logo, colors, voice)' },
  { query: `site:figma.com/community "${name}"`, purpose: 'Figma files (official only; community copies are hints)' },
  { query: `"${name}" press kit logo`, purpose: 'official logo files and usage rules' },
  { query: `"${name}" design system case study`, purpose: 'write-ups by the team or agency (hints, trust C)' },
];
for (const p of site.componentPrefixes || []) if (p.prefix !== slug) searches.push({ query: `"${p.prefix}" design system ${name}`, purpose: `the component library behind the <${p.prefix}-*> elements on the site (${p.count} kinds)` });
const web_searches = searches.map((s) => ({ ...s, status: 'todo', results: [], notes: '', ...(prevSearch.get(s.query) ? { status: prevSearch.get(s.query).status, results: prevSearch.get(s.query).results, notes: prevSearch.get(s.query).notes } : {}) }));
for (const s of prev?.web_searches || []) if (!web_searches.some((w) => w.query === s.query)) web_searches.push(s); // searches the agent added
for (const r of prev?.references || []) if (!references.some((x) => x.url === r.url)) references.push(r); // references the agent added

const order = { A: 0, 'A?': 1, B: 2, 'B?': 3, C: 4 };
references.sort((a, b) => (order[a.trust] ?? 9) - (order[b.trust] ?? 9) || a.kind.localeCompare(b.kind));
const out = {
  $comment: 'Step 2 (analysis/steps/02-discover.md). discover.mjs fills site, references and web_searches. The agent runs each web search, adds what it finds to references (how_found: "web search"), opens each reference and sets status (used | checked-not-useful | unreachable | not-official), use (tokens, components, rules, assets, voice) and notes. Re-running discover.mjs keeps those fields.',
  design_system: ds, generated: today(), source: home, offline, site, references, web_searches,
};
writeJSON(outFile, out);

// ---------- sources.md ----------
const L = [`# Sources: ${name}`, '', `Generated by \`node analysis/scripts/discover.mjs ${ds}\` on ${today()}${offline ? ' (offline)' : ''}. Edit **sources.json**, not this file.`, ''];
L.push('## The site', '', `- Pages read: ${site.pages.map((p) => `${p.url} (${p.status})`).join('; ')}`);
L.push(`- Stylesheets: ${site.stylesheets.length} (${site.stylesheets.filter((s) => s.status?.startsWith('read')).length} read)`);
L.push(`- CSS custom properties: ${site.cssVars.total}${site.cssVars.prefixes.length ? `; prefixes ${site.cssVars.prefixes.map((p) => `\`${p.prefix}\` ×${p.count}`).join(', ')}` : ''}`);
L.push(`- UI framework: ${site.frameworks.map((f) => `${f.label} (${f.evidence})`).join('; ') || 'none recognized'}`);
L.push(`- Platform: ${site.platforms.map((p) => `${p.label}${p.evidence ? ` (${p.evidence})` : ''}`).join('; ') || 'none recognized'}`);
L.push(`- Color modes in the CSS: ${describeModes(site.modes) || 'none (one mode)'}`);
L.push(`- Fonts: ${site.fonts.map((f) => f.label).join('; ') || 'no font service seen'}${site.fontFaces?.length ? `; @font-face families: ${site.fontFaces.join(', ')}` : ''}`);
if (site.componentPrefixes?.length) L.push(`- Component library prefix: ${site.componentPrefixes.map((p) => `\`<${p.prefix}-*>\` (${p.count} kinds)`).join(', ')}: search for it by name`);
L.push(`- npm: ${npm.searched ? `${npm.packages.length} package(s) carry the brand name${npm.packages.length ? ': ' + npm.packages.map((p) => `\`${p.name}\``).join(', ') : ''}` : 'not searched'}`, '');
L.push('## References', '', '| Trust | Kind | Reference | How found | Status | Use |', '|---|---|---|---|---|---|');
for (const r of references) L.push(`| ${r.trust} | ${r.kind} | [${(r.title || r.url).replace(/\|/g, '/')}](${r.url}) | ${[].concat(r.how_found).join('; ')} | ${r.status} | ${(r.use || []).join(', ') || '-'} |`);
if (!references.length) L.push('| - | - | nothing found by the script | - | - | - |');
L.push('', 'Trust: **A** code the brand ships (values can be read), **A?** a package with the brand name: confirm the publisher is the brand, **B** official document (rules and intent), **B?** looks official, confirm, **C** hint only.', '');
L.push('## Web searches (the agent runs these)', '', '| Query | Looking for | Status |', '|---|---|---|');
for (const s of web_searches) L.push(`| \`${s.query}\` | ${s.purpose} | ${s.status}${s.results?.length ? ` (${s.results.length} result(s))` : ''} |`);
writeFile(exDir(ds, 'sources.md'), L.join('\n') + '\n');

const todo = web_searches.filter((s) => s.status === 'todo').length;
console.log(`wrote ${path.relative(ROOT, outFile)}: ${references.length} reference(s), ${site.frameworks.length} framework(s), ${site.cssVars.total} CSS variables, ${npm.packages.length} npm package(s), ${todo} web search(es) to run.`);
console.log(`Next: run the web searches and review each reference (analysis/steps/02-discover.md), then node analysis/scripts/capture.mjs ${ds}`);
