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
    // class attribute values split on spaces only (variants such as [&>svg]:size-4 contain > and quotes),
    // plus every other word in the file (classes set from inline scripts)
    const fromAttrs = [...html.matchAll(/\bclass="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/));
    const candidates = new Set([...fromAttrs, ...html.split(/[\s"'`<>]+/)].filter((t) => t && t.length < 160));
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
  // React: the same shell wrapped in a ready component (generated, never hand-written)
  let tsx = null;
  if (compiled) {
    const links = [...head, ...html.match(/<link[^>]*>/g) ?? []]
      .filter((l) => /rel="stylesheet"/.test(l))
      .map((l) => (l.match(/href="(https?:[^"]+)"/) ?? [])[1])
      .filter(Boolean);
    const allCss = [...[...new Set(links)].map((u) => `@import url("${u}");`), ...faces, css.trim()].join('\n');
    tsx = toTsx({ id, html, css: allCss, source: rel(source), brandName, portalName });
    if (!tsx) warnings.push(`skeleton "${id}": ${rel(source)} needs a <body> with exactly one <main>, so no generated React shell`);
  }

  html = html.replace(/^(\s*<!doctype html>\s*\n?)/i, `$1${note}`);
  if (!/^\s*<!doctype html>/i.test(html)) html = `<!doctype html>\n${note}${html}`;
  return { html, tsx, warnings, compiled, source: rel(source) };
}

// The HTML shell as a React component: header and footer markup as-is (innerHTML), the page as children in <main>,
// the shell's own inline scripts run once on mount (with document.body pointing at the shell root), the compiled CSS in a
// <style>. Nothing is translated by hand, so React and HTML always render the same shell.
const pascal = (id) => id.split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join('') || 'Shell';
const attrsOf = (txt) => Object.fromEntries([...txt.matchAll(/([\w:/-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
const jsxAttrs = (o) => Object.entries(o).map(([k, v]) => `${k === 'class' ? 'className' : k}=${JSON.stringify(v)}`).join(' ');

function toTsx({ id, html, css, source, brandName, portalName }) {
  const body = html.match(/<body([^>]*)>([\s\S]*)<\/body>/i);
  if (!body) return null;
  const scripts = [...body[2].matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1].trim()).filter(Boolean);
  const inner = body[2].replace(/<script[\s\S]*?<\/script>/gi, '');
  const mains = [...inner.matchAll(/<main\b([^>]*)>[\s\S]*?<\/main>/gi)];
  if (mains.length !== 1) return null;
  // the whole body goes in as one piece of markup (the slot can sit inside other regions, e.g. a content column),
  // with <main> emptied: the page is rendered into it with a portal
  const markup = inner.replace(mains[0][0], `<main${mains[0][1]}></main>`).replace(/<!--[\s\S]*?-->/g, '').replace(/\n\s*\n/g, '\n').trim();
  const rootAttrs = Object.fromEntries(Object.entries(attrsOf(body[1])).filter(([k]) => k === 'class' || k.startsWith('data-')));
  const name = pascal(id);
  const script = scripts.join('\n;\n');
  return `// GENERATED by scripts/build.mjs from ${source}: the "${id}" shell for ${brandName} / ${portalName} as a React component.
// Do not edit: rebuild. Same markup and CSS as shells/${id}.html (CSS compiled in, logo and fonts embedded), so it works
// with no other file. Place it at @/components/layout/${id}.tsx and render every page inside it:
//   <${name} activeHref="/current-path">page</${name}>
// Client-side component: the page is rendered into the shell's <main> once it is mounted.
import { useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"

const CSS = ${JSON.stringify(css)}
const MARKUP = ${JSON.stringify(markup)}
${script ? `// The shell's own behavior (menus, panels), taken from the HTML. It runs once, with document.body pointing at the shell root.
const SCRIPT = ${JSON.stringify(script)}
` : ''}
export type ${name}Props = {
  /** href of the active navigation item: it gets aria-current="page" */
  activeHref?: string
  children: ReactNode
}

export function ${name}({ activeHref, children }: ${name}Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [slot, setSlot] = useState<HTMLElement | null>(null)

  useLayoutEffect(() => {
    const root = ref.current
    if (!root) return
    setSlot(root.querySelector("main"))
    if (root.dataset.shellReady) return
    root.dataset.shellReady = "true"
${script ? `    const doc = new Proxy(document, {
      get: (d, k) => {
        if (k === "body") return root
        const v = Reflect.get(d, k)
        return typeof v === "function" ? v.bind(d) : v
      },
    })
    new Function("document", SCRIPT)(doc)
` : ''}  }, [])

  useLayoutEffect(() => {
    if (activeHref === undefined) return
    ref.current?.querySelectorAll("nav a[href]").forEach((a) => {
      if (a.getAttribute("href") === activeHref) a.setAttribute("aria-current", "page")
      else a.removeAttribute("aria-current")
    })
  }, [activeHref])

  return (
    <div ref={ref} ${jsxAttrs(rootAttrs)}>
      <style>{CSS}</style>
      <div style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: MARKUP }} />
      {slot && createPortal(children, slot)}
    </div>
  )
}
`;
}
