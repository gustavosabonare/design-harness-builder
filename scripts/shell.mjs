// Self-contained skeleton shells: one ready-to-use HTML file per skeleton, for every harness and every stack.
// Source: the skeleton's html-tailwind reference (references/html-tailwind/*.html). The build fills the brand slot,
// compiles the CSS it needs (Tailwind preflight + the harness theme + component classes + the utilities the file
// uses + the design system's stack-only stylesheet layers) into one <style>, and embeds the logo and self-hosted
// fonts as data URIs. Result: dist/<id>/shells/<skeleton>.html, which works by itself, with no theme script,
// no Tailwind CDN and no other file (web fonts from a font service are the only network request).
// Knows no brand: everything brand-specific comes from the tokens, assets.json and the skeleton files.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MIME = {
  svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif',
  woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf',
};
const dataUri = (file) => {
  const ext = path.extname(file).slice(1).toLowerCase();
  return `data:${MIME[ext] ?? 'application/octet-stream'};base64,${fs.readFileSync(file).toString('base64')}`;
};
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const CDN = 'https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4';

let twPromise;
const loadTailwind = () => (twPromise ??= import('tailwindcss').catch(() => null));

/**
 * @param {object} o
 * @param {string} o.id            skeleton id
 * @param {string} o.dir           skeleton folder (has references/html-tailwind/)
 * @param {string[]} o.cssDirs     folders with stack-only CSS layers, general to specific (design system, portal references/html-tailwind)
 * @param {string} o.themeCss      Tailwind source CSS of the harness theme (html-tailwind generator themeCss)
 * @param {{logo:object, fontLinks:string[], fontFaces:object[]}} o.assets
 * @param {[string,string][]} o.assetFiles  [dist path, absolute source] of the copied brand files
 * @param {string} o.brandName
 * @param {string} o.portalName
 * @param {string} o.root
 * @returns {Promise<{html:string|null, warnings:string[], compiled:boolean, source:string|null}>}
 */
export async function buildShell({ id, dir, cssDirs, themeCss, assets, assetFiles, brandName, portalName, root }) {
  const warnings = [];
  const rel = (f) => path.relative(root, f).split(path.sep).join('/');
  const refDir = path.join(dir, 'references', 'html-tailwind');
  const htmlFiles = fs.existsSync(refDir) ? fs.readdirSync(refDir).filter((f) => f.endsWith('.html')).sort() : [];
  if (!htmlFiles.length) {
    warnings.push(`skeleton "${id}": no html-tailwind reference in ${rel(refDir)}/, so no self-contained shell (shells/${id}.html). Every skeleton needs one, whatever the harness stack.`);
    return { html: null, warnings, compiled: false, source: null };
  }
  if (htmlFiles.length > 1) warnings.push(`skeleton "${id}": more than one .html in ${rel(refDir)}/; the shell uses ${htmlFiles[0]}`);
  const source = path.join(refDir, htmlFiles[0]);
  let html = fs.readFileSync(source, 'utf8');

  // ---------- stylesheet layers: design system, portal, then the skeleton's own (later wins on the same name) ----------
  const layers = new Map();
  for (const d of [...cssDirs, refDir]) {
    if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d).filter((x) => x.endsWith('.css')).sort()) layers.set(f, path.join(d, f));
  }
  const extraCss = [...layers].map(([f, p]) => `/* ${f} */\n${fs.readFileSync(p, 'utf8').trim()}`).join('\n\n');

  // ---------- strip what the shell no longer needs: theme script, CDN, local stylesheets ----------
  html = html
    .replace(/[ \t]*<script[^>]*src="[^"]*tailwind-theme\.js"[^>]*>\s*<\/script>\s*\n?/g, '')
    .replace(/[ \t]*<script[^>]*src="https:\/\/cdn\.jsdelivr\.net\/npm\/@tailwindcss\/browser[^"]*"[^>]*>\s*<\/script>\s*\n?/g, '')
    .replace(/[ \t]*<link[^>]*rel="stylesheet"[^>]*href="(?!https?:|\/\/)[^"]*"[^>]*>\s*\n?/g, '')
    .replace(/[ \t]*<link[^>]*href="(?!https?:|\/\/)[^"]*"[^>]*rel="stylesheet"[^>]*>\s*\n?/g, '');
  // the source's own header comment describes how to copy the reference; the shell gets its own
  html = html.replace(/^(\s*<!doctype html>\s*)<!--[\s\S]*?-->\s*/i, '$1');

  // ---------- brand slot and names ----------
  const logo = assets.logo.default ?? assets.logo.mark;
  const brandHtml = logo
    ? `<img src="${logo.file ? dataUri(logo.file) : esc(logo.url)}" alt="${esc(logo.alt || brandName)}" class="h-8 w-auto">`
    : esc(brandName);
  html = html.replaceAll('[BRAND]', brandHtml).replaceAll('[B]', esc([...brandName][0] ?? '')).replaceAll('[Portal name]', esc(portalName));

  // placeholders the build cannot fill (navigation, footer links): the shell is not finished until a design system
  // or portal skeleton supplies the real items. [Page title] is per page and expected.
  const left = [...new Set(html.replace(/<!--[\s\S]*?-->/g, '').match(/\[[A-Z][A-Za-z0-9 ._-]*\]/g) ?? [])].filter((x) => x !== '[Page title]');
  if (left.length) warnings.push(`skeleton "${id}": shells/${id}.html still has placeholders (${left.join(', ')}); give the portal its own skeleton with the real navigation and footer items`);

  // ---------- local asset references (logo variants, images) become data URIs ----------
  const byDist = new Map(assetFiles);
  html = html.replace(/(src|href)="(?:\.\/)?(design\/assets\/[^"]+)"/g, (m, attr, p) => {
    const f = byDist.get(p);
    if (!f) { warnings.push(`skeleton "${id}": ${p} is not a declared asset, left as a relative path`); return m; }
    return `${attr}="${dataUri(f)}"`;
  });

  // ---------- fonts: service links in <head>, self-hosted faces embedded ----------
  const head = [];
  for (const l of assets.fontLinks) {
    const href = (l.match(/href="([^"]+)"/) ?? [])[1];
    if (href && !html.includes(href)) head.push(l);
  }
  const faces = assets.fontFaces.map((f) =>
    `@font-face { font-family: "${f.family}"; src: url("${dataUri(f.file)}") format("${f.format}"); font-weight: ${f.weight}; font-style: ${f.style}; font-display: swap; }`);

  // ---------- CSS ----------
  const tw = await loadTailwind();
  let css;
  let compiled = false;
  if (tw?.compile) {
    const twDir = path.resolve(path.dirname(fileURLToPath(import.meta.resolve('tailwindcss'))), '..'); // dist/lib.mjs -> package root
    const input = `${fs.readFileSync(path.join(twDir, 'index.css'), 'utf8')}\n\n${themeCss}\n\n${extraCss}\n`;
    const compiler = await tw.compile(input, {
      base: root,
      loadStylesheet: async (idx) => { throw new Error(`@import "${idx}" is not supported in shell CSS`); },
      loadModule: async (idx) => { throw new Error(`@plugin/@config "${idx}" is not supported in shell CSS`); },
    });
    const candidates = new Set(html.split(/[\s"'`<>]+/).filter((t) => t && t.length < 120));
    css = compiler.build([...candidates]);
    compiled = true;
  } else {
    warnings.push(`skeleton "${id}": tailwindcss is not installed (run "npm install" at the repo root), so shells/${id}.html loads Tailwind from the CDN instead of carrying compiled CSS`);
  }
  const styleTags = [
    faces.length ? `<style data-harness="fonts">\n${faces.join('\n')}\n</style>` : '',
    compiled
      ? `<style data-harness="shell">\n${css.trim()}\n</style>`
      : `<style type="text/tailwindcss" data-harness="shell">\n${themeCss}\n\n${extraCss}\n</style>\n<script src="${CDN}"></script>`,
  ].filter(Boolean);
  const inject = [...head, ...styleTags].map((l) => `  ${l.replace(/\n/g, '\n  ')}`).join('\n');
  if (!/<\/head>/i.test(html)) {
    warnings.push(`skeleton "${id}": ${rel(source)} has no </head>, so no self-contained shell`);
    return { html: null, warnings, compiled: false, source: rel(source) };
  }
  html = html.replace(/<\/head>/i, `${inject}\n</head>`);

  const note = `<!-- GENERATED by scripts/build.mjs from ${rel(source)}: the "${id}" shell for ${esc(brandName)} / ${esc(portalName)}, self-contained.
     ${compiled ? 'The CSS is compiled in (Tailwind preflight, the harness theme and component classes, the utilities this file uses, the design system stylesheet layers)' : 'The theme is inlined and Tailwind loads from its CDN (tailwindcss was not installed at build time)'}; the logo and self-hosted fonts are embedded. Do not edit: rebuild.
     Use: copy the whole file, write the page ONLY inside <main id="content">, set aria-current="page" on the active navigation item and replace any [BRACKETED] text left.
     ${compiled ? 'Only the classes already in this file are compiled in. For new utility classes inside the content slot, add the two <script> tags from the stack skill (theme + Tailwind CDN) or use the stack\'s own setup.' : ''} -->
`;
  html = html.replace(/^(\s*<!doctype html>\s*\n?)/i, `$1${note}`);
  if (!/^\s*<!doctype html>/i.test(html)) html = `<!doctype html>\n${note}${html}`;
  return { html, warnings, compiled, source: rel(source) };
}
