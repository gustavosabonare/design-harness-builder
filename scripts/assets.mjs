// Asset layer of the build: logo, fonts and icon library of a design system (portal overrides win per key).
// Reads design-systems/<ds>/assets.json and portals/<portal>/assets.json; file paths are relative to each json.
// Returns text files (design/fonts.css, the `assets` skill) and binary files to copy into dist/<id>/design/assets/.
import fs from 'node:fs';
import path from 'node:path';

const SYSTEM_FONTS = new Set([
  'system-ui', '-apple-system', 'blinkmacsystemfont', 'ui-sans-serif', 'ui-serif', 'ui-monospace', 'sans-serif', 'serif', 'monospace', 'cursive',
  'arial', 'arial narrow', 'helvetica', 'helvetica neue', 'segoe ui', 'georgia', 'times', 'times new roman', 'courier', 'courier new',
  'verdana', 'tahoma', 'menlo', 'consolas', 'sf mono', 'sf pro', 'sf pro text', 'sf pro display',
]);
const LOGO_VARIANTS = ['default', 'inverse', 'mark'];
const FONT_FORMATS = { woff2: 'woff2', woff: 'woff', ttf: 'truetype', otf: 'opentype' };

const readJson = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null);

/**
 * @param {{dsDir:string, portalDir:string, root:string, flat:Map<string,{$value:any}>, brandStatus:string, stack:string}} o
 */
export function buildAssets({ dsDir, portalDir, root, flat, brandStatus, stack }) {
  const errors = [];
  const warnings = [];
  const texts = []; // [rel, content]
  const files = []; // [rel, absolute source]
  const rel = (f) => path.relative(root, f).split(path.sep).join('/');

  // ---------- load and merge (portal wins per key; logo per variant) ----------
  const layers = [[dsDir, readJson(path.join(dsDir, 'assets.json'))], [portalDir, readJson(path.join(portalDir, 'assets.json'))]].filter(([, j]) => j);
  const a = { status: undefined, logo: {}, fonts: [], icons: { library: 'lucide' } };
  const sources = [];
  for (const [dir, j] of layers) {
    sources.push(rel(path.join(dir, 'assets.json')));
    if (j.status) a.status = j.status;
    for (const [v, spec] of Object.entries(j.logo ?? {})) {
      if (!LOGO_VARIANTS.includes(v)) { errors.push(`assets.json: unknown logo variant "${v}" (use ${LOGO_VARIANTS.join(', ')})`); continue; }
      a.logo[v] = { ...spec, base: dir };
    }
    if (j.fonts) {
      // a font family declared again in the portal replaces the design system's
      const fams = new Set(j.fonts.map((f) => f.family?.toLowerCase()));
      a.fonts = [...a.fonts.filter((f) => !fams.has(f.family.toLowerCase())), ...j.fonts.map((f) => ({ ...f, base: dir }))];
    }
    if (j.icons) a.icons = { ...j.icons, base: dir };
  }
  a.status ??= brandStatus === 'approximate' ? 'placeholder' : 'real';
  if (!['real', 'placeholder'].includes(a.status)) errors.push(`assets.json: status must be "real" or "placeholder", got "${a.status}"`);
  if (a.status === 'real' && brandStatus === 'approximate') warnings.push('assets.json says status "real" but DESIGN.md says the brand is approximate: real brand assets in a test harness');

  const fileOf = (spec, what) => {
    const src = path.resolve(spec.base, spec.file);
    if (!fs.existsSync(src)) { errors.push(`${what}: file not found: ${rel(src)}`); return null; }
    return src;
  };

  // ---------- logo ----------
  const logoRows = [];
  const logoOut = {}; // variant -> { file (absolute) | url, alt }: for the self-contained shells
  for (const v of LOGO_VARIANTS) {
    const spec = a.logo[v];
    if (!spec) continue;
    if (!spec.alt) errors.push(`assets.json: logo.${v} needs "alt" (the brand name as read by screen readers)`);
    let where;
    if (spec.file) {
      const src = fileOf(spec, `logo.${v}`);
      if (!src) continue;
      where = `design/assets/logo/${path.basename(src)}`;
      files.push([where, src]);
      logoOut[v] = { file: src, alt: spec.alt ?? '' };
    } else if (spec.url) { where = spec.url; logoOut[v] = { url: spec.url, alt: spec.alt ?? '' }; }
    else { errors.push(`assets.json: logo.${v} needs "file" or "url"`); continue; }
    logoRows.push(`| \`${v}\` | \`${where}\` | ${spec.alt ?? ''} | ${spec.use ?? ''} |`);
  }

  // ---------- fonts ----------
  const faces = [];
  const faceFiles = []; // { family, file (absolute), format, weight, style }: for the self-contained shells
  const links = [];
  const google = [];
  const fontRows = [];
  for (const f of a.fonts) {
    if (!f.family) { errors.push('assets.json: a font without "family"'); continue; }
    if (f.source === 'google') {
      const w = (f.weights ?? [400]).slice().sort((x, y) => x - y);
      google.push(`family=${f.family.replace(/ /g, '+')}:wght@${w.join(';')}`);
      fontRows.push(`| ${f.family} | Google Fonts (${w.join(', ')}) |`);
    } else if (f.source === 'url') {
      if (!f.css) { errors.push(`assets.json: font "${f.family}" with source "url" needs "css"`); continue; }
      links.push(`<link rel="stylesheet" href="${f.css}">`);
      fontRows.push(`| ${f.family} | ${f.css} |`);
    } else if (f.source === 'files') {
      const got = [];
      for (const face of f.files ?? []) {
        const src = fileOf({ ...face, base: f.base }, `font "${f.family}"`);
        if (!src) continue;
        const ext = path.extname(src).slice(1).toLowerCase();
        if (!FONT_FORMATS[ext]) { errors.push(`font "${f.family}": unsupported file type .${ext} (woff2, woff, ttf, otf)`); continue; }
        const out = `design/assets/fonts/${path.basename(src)}`;
        files.push([out, src]);
        faceFiles.push({ family: f.family, file: src, format: FONT_FORMATS[ext], weight: face.weight ?? 400, style: face.style ?? 'normal' });
        faces.push(`@font-face {\n  font-family: "${f.family}";\n  src: url("assets/fonts/${path.basename(src)}") format("${FONT_FORMATS[ext]}");\n  font-weight: ${face.weight ?? 400};\n  font-style: ${face.style ?? 'normal'};\n  font-display: swap;\n}`);
        got.push(`${face.weight ?? 400}${face.style === 'italic' ? 'i' : ''}`);
      }
      fontRows.push(`| ${f.family} | Files in \`design/assets/fonts/\` (${got.join(', ') || 'none'}) |`);
    } else errors.push(`assets.json: font "${f.family}" needs "source": "google", "files" or "url"`);
  }
  if (google.length) links.unshift(
    '<link rel="preconnect" href="https://fonts.googleapis.com">',
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
    `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${google.join('&')}&display=swap">`,
  );
  // every first family of a font token must be loadable
  const declared = new Set(a.fonts.map((f) => f.family?.toLowerCase()));
  const missing = new Map(); // family -> font tokens using it
  for (const [k, tok] of flat) {
    if (!/^font\./.test(k)) continue;
    const first = String((Array.isArray(tok.$value) ? tok.$value : [tok.$value])[0]).replace(/["']/g, '');
    if (!SYSTEM_FONTS.has(first.toLowerCase()) && !declared.has(first.toLowerCase())) missing.set(first, [...(missing.get(first) ?? []), k]);
  }
  for (const [fam, ks] of missing) warnings.push(`${ks.join(', ')} use${ks.length > 1 ? '' : 's'} "${fam}" but no assets.json declares where it comes from (fonts[].source)`);
  if (faces.length) texts.push(['design/fonts.css', `/* GENERATED by scripts/build.mjs from assets.json. Do not edit: rebuild. */\n/* @font-face for the brand's self-hosted fonts. Web font links are in the assets skill. */\n\n${faces.join('\n\n')}\n`]);

  // ---------- icons ----------
  const ic = a.icons;
  let iconText;
  if (!ic.library || ic.library === 'lucide') {
    iconText = stack === 'react-shadcn-tailwind'
      ? 'Library: **Lucide**, package `lucide-react` (`import { Search } from "lucide-react"`). No other icon set.'
      : 'Library: **Lucide** (https://lucide.dev). Copy the inline SVG, keep `stroke="currentColor"`. No other icon set.';
  } else if (ic.library === 'custom') {
    const dir = ic.dir ? path.resolve(ic.base, ic.dir) : null;
    if (!dir || !fs.existsSync(dir)) errors.push(`assets.json: icons.dir not found: ${dir ? rel(dir) : '(missing "dir")'}`);
    const svgs = dir && fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.svg')).sort() : [];
    if (dir && !svgs.length) errors.push(`assets.json: no .svg files in ${rel(dir)}`);
    for (const s of svgs) files.push([`design/assets/icons/${s}`, path.join(dir, s)]);
    const how = stack === 'react-shadcn-tailwind'
      ? 'Turn the SVG markup into a small component in `@/components/icons/` (one per icon, `className` passed to the `<svg>`). Do not use `<img>` for icons: they must take `currentColor`.'
      : 'Paste the SVG markup inline. Do not use `<img>` for icons: they must take `currentColor`.';
    iconText = `Library: **the brand's own set**, ${svgs.length} SVGs in \`design/assets/icons/\`. ${how} Only these icons; if one is missing, say so instead of drawing it or taking it from another set.${ic.notes ? `\n\n${ic.notes}` : ''}\n\nAvailable: ${svgs.map((s) => `\`${s.slice(0, -4)}\``).join(', ')}`;
  } else {
    const use = stack === 'react-shadcn-tailwind' ? ic.react : ic.html;
    if (!use) warnings.push(`assets.json: icons.library "${ic.library}" has no "${stack === 'react-shadcn-tailwind' ? 'react' : 'html'}" entry for this stack`);
    iconText = `Library: **${ic.library}**${ic.docs ? ` (${ic.docs})` : ''}. ${use ? `In this stack: ${use}.` : ''} No other icon set.${ic.notes ? `\n\n${ic.notes}` : ''}`;
  }

  // ---------- skill ----------
  const placeholder = a.status === 'placeholder';
  const logoText = logoRows.length
    ? `| Variant | File | alt | Use |\n|---|---|---|---|\n${logoRows.join('\n')}\n\n${stack === 'react-shadcn-tailwind' ? 'React: import the file as a module (`import logo from "<relative path>/design/assets/logo/…"`) and render `<img src={logo} alt="…">`.' : 'HTML: `<img src="design/assets/logo/…" alt="…">` inside the brand link.'} Give it a height from the scale (e.g. \`h-6\`, \`h-8\`), never stretch it, never recolor it, never redraw it as SVG or text.`
    : 'No logo file: write the brand name as text in `font.display` (`type-heading`) inside the brand link. Never draw, trace or download a logo.';
  const fontText = fontRows.length
    ? `| Family | Source |\n|---|---|\n${fontRows.join('\n')}\n\n${links.length ? `Put these tags in \`<head>\` (React: \`index.html\` or the root layout), before any stylesheet:\n\n\`\`\`html\n${links.join('\n')}\n\`\`\`\n` : ''}${faces.length ? `\nSelf-hosted faces are declared in \`design/fonts.css\`: ${stack === 'react-shadcn-tailwind' ? 'add `@import "../design/fonts.css";` to `globals.css` next to the tokens import' : 'add `<link rel="stylesheet" href="design/fonts.css">` in `<head>`'}.\n` : ''}\nThe font tokens (\`font-display\`, \`font-body\`, \`type-*\`) already name these families. Never add other fonts.`
    : 'No font sources declared: the font tokens fall back to system fonts. Do not load fonts that are not listed here.';
  const skill = `---
name: assets
description: The brand's logo, fonts and icon library and how to use them in this stack. Read it before placing a logo, loading a font or using an icon.
---

# Assets

${placeholder ? '> **Placeholder assets.** This brand is approximated for testing: the logo is the brand name as text and the fonts are open substitutes. Never fetch, trace or embed the real brand\'s logo, fonts, icons or images.\n' : '> **Real brand assets**, licensed for this project. Use only the files and sources listed here; never take brand assets from elsewhere.\n'}
## Logo

${logoText}

## Fonts

${fontText}

## Icons

${iconText}

Icons are decorative by default (\`aria-hidden="true"\`); an icon-only button gets an \`aria-label\`. Sizes from the scale (\`size-4\`, \`size-5\`, \`size-6\`).

## Images

No brand imagery is shipped: use the stack's image placeholder (\`AspectRatio\` / \`.media\`) with \`role="img"\` and an \`aria-label\` that says what the image would show. Never hotlink stock or brand photos.

Sources: ${sources.length ? sources.map((s) => `\`${s}\``).join(', ') : 'none (defaults)'}.
`;
  texts.push(['.agents/skills/assets/SKILL.md', skill]);

  return {
    texts, files, errors, warnings,
    shell: { logo: logoOut, fontLinks: links, fontFaces: faceFiles },
    summary: { status: a.status, logo: Object.keys(a.logo), fonts: a.fonts.map((f) => `${f.family} (${f.source})`), icons: ic.library ?? 'lucide', fonts_css: faces.length > 0 },
  };
}
