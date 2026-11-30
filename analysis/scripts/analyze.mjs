#!/usr/bin/env node
// Step 4 (automatic): turns the raw captures into facts. No guessing of roles beyond fixed, documented rules.
// Reads  design-systems/<ds>/_extraction/capture/*.json
// Writes design-systems/<ds>/_extraction/analysis.json (for map.mjs) and analysis.md (for people and the LLM step)
// Usage: node analysis/scripts/analyze.mjs <ds>
// Every rule used here is listed in analysis/RULES.md (section "analyze").
import path from 'node:path';
import { args, dsId, exDir, fail, readJSON, writeJSON, writeFile, captureFiles, ROOT } from './lib/common.mjs';
import { opaque, alpha, over, luminance, contrast, hsl, colorful, deltaE } from './lib/color.mjs';
import { profile as densityProfile, combine as densityCombine, sentence as densitySentence, LABELS as DENSITY_LABELS } from './lib/density.mjs';

const { pos } = args();
const ds = dsId(pos, 'analyze.mjs');
const files = captureFiles(ds);
if (!files.length) fail(`no captures in design-systems/${ds}/_extraction/capture/. Run capture first.`);
const caps = files.map((f) => ({ file: path.basename(f), ...readJSON(f) }));
for (const c of caps) if (c.format !== 'design-capture/1') fail(`${c.file}: unknown capture format ${c.format}`);

const widths = [...new Set(caps.map((c) => c.viewport.width))].sort((a, b) => b - a);
const W = widths[0], N = widths[widths.length - 1];
const wide = caps.filter((c) => c.viewport.width === W);
const narrow = caps.filter((c) => c.viewport.width === N);

// ---------- helpers ----------
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const modeBy = (items, key, weight = () => 1) => {
  const m = new Map();
  for (const it of items) { const k = key(it); if (k === null || k === undefined) continue; m.set(k, (m.get(k) || 0) + weight(it)); }
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([value, w]) => ({ value, weight: Math.round(w * 100) / 100 }));
};
const top1 = (items, key, weight) => modeBy(items, key, weight)[0]?.value ?? null;
const near = (a, b, tol = 1.5) => a && b && deltaE(a, b) <= tol;
const r2 = (n) => Math.round(n * 1000) / 1000;
const isHeading = (t) => !!t.heading || /^h[1-6]$/.test(t.tag);
// one long text block (legal disclaimer) must not outvote many short ones: cap each style's weight
const cw = (t) => Math.min(t.chars, 400);

// ---------- palette (all colors with where they are used) ----------
const palette = new Map();
const use = (hex, kind, w) => {
  if (!hex) return;
  const e = palette.get(hex) || { hex, text: 0, surface: 0, control: 0, border: 0, vars: [] };
  e[kind] += w; palette.set(hex, e);
};
for (const c of wide) {
  for (const t of c.text) use(t.color, 'text', t.chars);
  for (const s of c.surfaces) use(s.bg, 'surface', Math.round(s.area / 1000));
  for (const k of c.controls) { use(k.bg, 'control', k.count); use(k.color, 'control', k.count); if (k.border) use(k.border, 'control', k.count); }
  for (const b of c.borders) use(b.color, 'border', b.count);
}
const varColors = {};
for (const c of caps) Object.assign(varColors, c.vars.color);
for (const [name, hex] of Object.entries(varColors)) {
  const e = palette.get(hex) || [...palette.values()].find((p) => p.hex === hex);
  if (e) e.vars.push(name);
}
const varsFor = (hex) => Object.entries(varColors).filter(([, v]) => v === hex || (hex && v.slice(0, 7) === hex && hex.length === 7 && v.length === 7)).map(([k]) => k).slice(0, 4);
const paletteList = [...palette.values()]
  .map((e) => ({ ...e, score: Math.round(e.text / 50 + e.surface / 20 + e.control * 3 + e.border), colorful: colorful(opaque(e.hex)), hsl: hsl(opaque(e.hex)), vars: e.vars.slice(0, 4) }))
  .sort((a, b) => b.score - a.score);

// ---------- page background and theme ----------
const bodyBg = top1(wide, (c) => c.page.bodyBg || c.page.htmlBg);
const textBg = top1(wide.flatMap((c) => c.text), (t) => t.bg, (t) => t.chars);
// body transparent: the background of the page bands (children of <main>, so header and footer never count),
// weighted by height; then the widest full-width surface that is not the header/footer fill; then the text background
const shellBgs = new Set(wide.flatMap((c) => [c.shell?.header?.bg, c.shell?.footer?.bg]).filter(Boolean).map(opaque));
const mainBandBg = modeBy(wide.flatMap((c) => c.bands).filter((b) => b.bg && alpha(b.bg) >= 0.99), (b) => opaque(b.bg), (b) => b.height)[0]?.value;
const fullBands = wide.flatMap((c) => c.surfaces.filter((s) => s.widthRatio >= 0.9 && !shellBgs.has(opaque(s.bg))));
const widestBand = modeBy(fullBands.filter((s) => alpha(s.bg) >= 0.99), (s) => s.bg, (s) => s.area)[0]?.value;
const pageBg = bodyBg || mainBandBg || widestBand || textBg || '#FFFFFF';
const theme = luminance(opaque(pageBg)) < 0.18 ? 'dark' : 'light';
const toneOf = (hex) => (luminance(over(hex, pageBg)) < 0.18 ? 'dark' : 'light');
const bandList = wide.flatMap((c) => c.bands.map((b) => ({ ...b, page: c.file })));
const bandTones = modeBy(bandList, (b) => opaque(b.bg), (b) => b.height).map((x) => ({ bg: x.value, height: x.weight, tone: toneOf(x.value) }));
const totalBandH = sum(bandTones.map((b) => b.height)) || 1;
const otherToneShare = r2(sum(bandTones.filter((b) => b.tone !== theme).map((b) => b.height)) / totalBandH);

// ---------- text colors per background ----------
// the same style on several pages (menus, tickers, footers repeat on every page) counts once, at its largest
const mergePages = (list) => {
  const m = new Map();
  for (const t of list) {
    const k = [t.tag, t.heading, t.size, t.weight, t.lineHeight, t.tracking, t.transform, t.font, t.color, t.bg].join('|');
    const e = m.get(k);
    if (!e) m.set(k, { ...t });
    else { e.count = Math.max(e.count, t.count); e.chars = Math.max(e.chars, t.chars); e.firstFold ||= t.firstFold; }
  }
  return [...m.values()];
};
// text whose color is almost its measured background sits on an image or gradient the capture cannot see
// (white text over a photo): its background is unknown, so it never decides a text role
const overMedia = (t) => t.color && t.bg && contrast(opaque(t.color), opaque(t.bg)) < 1.5;
const textsWide = mergePages(wide.flatMap((c) => c.text)).filter((t) => !overMedia(t));
const onBg = (bg) => textsWide.filter((t) => near(t.bg, bg, 2));
const textRoles = (bg) => {
  const ts = onBg(bg);
  if (!ts.length) return null;
  const fg = top1(ts.filter((t) => isHeading(t) || t.weight >= 600), (t) => t.color, cw) || top1(ts, (t) => t.color, cw);
  // supporting text: body-sized (>= 14px, so small legal print does not decide it), neutral, clearly apart from the foreground
  const others = ts.filter((t) => t.color && !near(t.color, fg, 10) && !isHeading(t) && t.size >= 14 && colorful(opaque(t.color)) < 0.25);
  const muted = top1(others, (t) => t.color, cw);
  return { bg, foreground: fg, mutedForeground: muted, chars: sum(ts.map((t) => t.chars)) };
};
const pageText = textRoles(pageBg) || { bg: pageBg, foreground: top1(textsWide, (t) => t.color, cw), mutedForeground: null };

// ---------- cards ----------
const cardCands = wide.flatMap((c) => c.surfaces)
  // translucent panels (glass cards over a hero image) are decoration of that band, not the page's card surface
  .filter((s) => s.widthRatio <= 0.6 && s.count >= 2 && alpha(s.bg) >= 0.9 && (!near(s.bg, pageBg, 1) || s.shadow))
  .map((s) => ({ ...s, tone: toneOf(s.bg), score: s.count * Math.sqrt(s.area / s.count) }))
  .sort((a, b) => b.score - a.score);
const cardsSameTone = cardCands.filter((s) => s.tone === theme);
const card = cardsSameTone[0] || cardCands[0] || null;
const cardText = card ? textRoles(card.bg) : null;

// ---------- controls (buttons) ----------
const ctrlWide = wide.flatMap((c) => c.controls);
const kindOf = (k) => {
  if (k.bg && alpha(k.bg) >= 0.5 && !near(k.bg, k.ambientBg, 0.5)) return 'filled';
  if (k.bg && alpha(k.bg) < 0.5) return 'tinted';
  if (k.border && k.borderWidth > 0) return 'outline';
  return 'text';
};
const groups = new Map();
for (const k of ctrlWide) {
  const kind = kindOf(k);
  const key = `${kind}|${kind === 'outline' ? opaque(k.border) : kind === 'text' ? opaque(k.color || '#000000') : k.bg}`;
  const g = groups.get(key) || { kind, bg: kind === 'filled' || kind === 'tinted' ? k.bg : null, border: k.border, items: [] };
  g.items.push(k); groups.set(key, g);
}
const variants = [...groups.values()].map((g) => {
  const w = (k) => k.count + (k.firstFold ? 3 : 0);
  const weight = sum(g.items.map(w));
  return {
    kind: g.kind, bg: g.bg, border: g.kind === 'outline' ? top1(g.items, (k) => k.border, w) : null,
    color: top1(g.items, (k) => k.color, w), ambientBg: top1(g.items, (k) => opaque(k.ambientBg), w),
    radius: top1(g.items, (k) => k.radius, w), heights: modeBy(g.items, (k) => k.height, w).map((x) => x.value).slice(0, 3),
    paddingX: top1(g.items, (k) => k.paddingX, w), size: top1(g.items, (k) => k.size, w), weight: top1(g.items, (k) => k.weight, w),
    transform: top1(g.items, (k) => k.transform, w), count: sum(g.items.map((k) => k.count)), firstFold: g.items.some((k) => k.firstFold),
    samples: [...new Set(g.items.flatMap((k) => k.samples))].slice(0, 5), score: weight,
  };
}).map((v) => ({ ...v, rank: Math.round(v.score * (v.kind === 'filled' ? 1 + 2 * colorful(opaque(v.bg)) : 0.5) * 10) / 10 }))
  .sort((a, b) => b.rank - a.rank);
// buttons sitting on a band of the other tone (e.g. a white button on a dark promo band) are that tone's primary,
// not the page's secondary: roles are chosen among buttons on the page's own tone first
const onTheme = (v) => !v.ambientBg || toneOf(v.ambientBg) === theme;
const filled = variants.filter((v) => v.kind === 'filled');
const primaryBtn = filled.find(onTheme) || filled[0] || null;
const secondaryBtn = filled.find((v) => v !== primaryBtn && onTheme(v) && !near(v.bg, primaryBtn?.bg, 3))
  || variants.find((v) => v !== primaryBtn && onTheme(v) && v.kind === 'outline')
  || variants.find((v) => v !== primaryBtn && v.kind === 'outline') || null;
const otherPrimaryBtn = filled.find((v) => !onTheme(v) && v !== primaryBtn) || null;

// ---------- fields ----------
const fieldsAll = caps.flatMap((c) => c.fields);
const fieldInfo = fieldsAll.length ? {
  border: top1(fieldsAll, (f) => (f.borderWidth > 0 ? f.border : f.borderBottomWidth > 0 ? f.borderBottom : null), (f) => f.count),
  style: top1(fieldsAll, (f) => (f.borderWidth > 0 ? 'box' : f.borderBottomWidth > 0 ? 'underline' : 'filled'), (f) => f.count),
  bg: top1(fieldsAll, (f) => f.bg, (f) => f.count), radius: top1(fieldsAll, (f) => f.radius, (f) => f.count),
  height: top1(fieldsAll, (f) => f.height, (f) => f.count), ambientBg: top1(fieldsAll, (f) => opaque(f.ambientBg), (f) => f.count), count: sum(fieldsAll.map((f) => f.count)),
} : null;

// ---------- borders ----------
const borderAll = wide.flatMap((c) => c.borders);
const fieldBorders = new Set(fieldsAll.flatMap((f) => [f.border, f.borderBottom]).filter(Boolean));
const ctrlBorders = new Set(ctrlWide.map((k) => k.border).filter(Boolean));
// dividers drawn on the page's own tone first (a footer's lines on a navy band are not the page divider)
const dividerCands = borderAll.filter((b) => !fieldBorders.has(b.color) && !ctrlBorders.has(b.color) && !(b.onBg && near(b.color, b.onBg, 1)));
const divider = top1(dividerCands.filter((b) => !b.onBg || toneOf(b.onBg) === theme), (b) => b.color, (b) => b.count) || top1(dividerCands, (b) => b.color, (b) => b.count);

// ---------- typography ----------
const sysFonts = /^(arial|helvetica|helvetica neue|system-ui|-apple-system|blinkmacsystemfont|segoe ui|sans-serif|serif|times new roman|georgia|verdana|tahoma)$/i;
// families published under the SIL Open Font License or Apache (Google Fonts): safe even when the site self-hosts them
const openFonts = /^(inter|inter tight|roboto|roboto (flex|condensed|slab|mono|serif)|open sans|lato|montserrat|poppins|source (sans|serif|code)( pro| 3| 4)?|noto (sans|serif)[\w ]*|ibm plex (sans|serif|mono)[\w ]*|dm (sans|serif display|serif text|mono)|work sans|nunito( sans)?|raleway|merriweather( sans)?|playfair display|lora|pt (sans|serif)|rubik|manrope|figtree|plus jakarta sans|outfit|space grotesk|space mono|libre (franklin|baskerville|caslon text)|barlow( condensed| semi condensed)?|karla|mulish|fira (sans|code|mono)|ubuntu|oswald|archivo|public sans|red hat (display|text)|sora|lexend|urbanist|albert sans|onest|geist( mono)?|jetbrains mono|crimson (text|pro)|eb garamond|cormorant( garamond)?|spectral|newsreader|fraunces|literata|bitter|zilla slab|josefin sans|quicksand|cabin|heebo|assistant|hind|titillium web|exo 2|overpass|asap|chivo|epilogue|be vietnam pro|instrument (sans|serif)|bricolage grotesque|schibsted grotesk)$/i;
const fontUse = modeBy(textsWide, (t) => t.font, cw);
const bodyFont = top1(textsWide.filter((t) => !isHeading(t) && t.size >= 13 && t.size <= 20), (t) => t.font, cw) || fontUse[0]?.value;
const displayFont = top1(textsWide.filter((t) => isHeading(t) || t.size >= 24), (t) => t.font, cw) || bodyFont;
const sources = [...new Set(caps.flatMap((c) => c.fonts.sources))];
const fontStatus = (f) => {
  if (!f) return 'unknown';
  if (sysFonts.test(f)) return 'system';
  if (openFonts.test(f)) return 'open (known open-source family; self-hosting is allowed by its license)';
  if (sources.some((s) => s.startsWith(`${f} <-`) && /gstatic|googleapis|bunny/.test(s)) || sources.some((s) => /fonts\.googleapis/.test(s) && s.toLowerCase().includes(f.toLowerCase().replace(/ /g, '+')))) return 'open (served by a public font CDN)';
  if (sources.some((s) => /typekit|fonts\.com|monotype/.test(s))) return 'licensed (commercial font service)';
  return 'self-hosted or unknown: check the license';
};
const fontFaces = modeBy(caps.flatMap((c) => c.fonts.faces), (f) => `${f.family} ${f.weight}${f.style !== 'normal' ? ' ' + f.style : ''}`).map((x) => x.value).slice(0, 20);

const scaleFrom = (texts) => {
  const by = new Map();
  for (const t of texts) {
    if (typeof t.size !== 'number') continue;
    const k = Math.round(t.size);
    const e = by.get(k) || { size: k, items: [] };
    e.items.push(t); by.set(k, e);
  }
  return [...by.values()].map((e) => {
    const w = cw;
    const lhs = e.items.filter((t) => typeof t.lineHeight === 'number');
    return {
      size: e.size, chars: sum(e.items.map(w)), rawChars: sum(e.items.map((t) => t.chars)), count: sum(e.items.map((t) => t.count)),
      // elements that are not links or buttons: navigation and button labels must not define the caption size
      staticCount: sum(e.items.filter((t) => !/^(a|button|label)$/.test(t.tag)).map((t) => t.count)),
      tags: modeBy(e.items, (t) => t.tag, w).slice(0, 4).map((x) => x.value),
      headingChars: sum(e.items.filter(isHeading).map(w)),
      weight: top1(e.items, (t) => t.weight, w), lineHeight: top1(lhs, (t) => t.lineHeight, w),
      tracking: top1(e.items, (t) => (t.tracking === 'normal' ? 0 : t.tracking), w), transform: top1(e.items, (t) => t.transform, w),
      font: top1(e.items, (t) => t.font, w), sample: e.items.sort((a, b) => b.chars - a.chars)[0].sample,
      // style of paragraphs at this size (p, li, blockquote, dd), weighted by their full length: the body text style
      // must come from running text, not from menu labels that happen to share the size
      running: (() => { const ps = e.items.filter((t) => /^(p|li|blockquote|dd)$/.test(t.tag) && !isHeading(t)); if (!ps.length) return null; const rw = (t) => t.chars;
        return { chars: sum(ps.map(rw)), weight: top1(ps, (t) => t.weight, rw), lineHeight: top1(ps.filter((t) => typeof t.lineHeight === 'number'), (t) => t.lineHeight, rw), tracking: top1(ps, (t) => (t.tracking === 'normal' ? 0 : t.tracking), rw), transform: top1(ps, (t) => t.transform, rw) }; })(),
    };
  }).sort((a, b) => b.size - a.size);
};
const scale = scaleFrom(textsWide);
const scaleNarrow = scaleFrom(narrow.flatMap((c) => c.text));
const tagSize = (tag) => top1(textsWide.filter((t) => (t.heading || t.tag) === tag), (t) => Math.round(t.size), cw);
const headingTags = Object.fromEntries(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map((h) => [h, tagSize(h)]).filter(([, v]) => v));

// ---------- shapes, spacing, layout, elevation, motion ----------
const radiiAll = wide.flatMap((c) => c.radii);
const spacingAll = caps.flatMap((c) => c.spacing);
const shareDiv = (u) => r2(sum(spacingAll.filter((s) => Math.abs(s.value / u - Math.round(s.value / u)) < 0.13).map((s) => s.count)) / (sum(spacingAll.map((s) => s.count)) || 1));
const spacingShares = { 2: shareDiv(2), 4: shareDiv(4), 8: shareDiv(8) };
const contWide = wide.flatMap((c) => c.containers).filter((c) => typeof c.maxWidth === 'number' && c.maxWidth >= 900);
const contNarrow = narrow.flatMap((c) => c.containers);
const maxWidth = top1(contWide, (c) => c.maxWidth, (c) => c.count);
const gutterNarrow = top1(contNarrow.filter((c) => typeof c.paddingX === 'number' && c.paddingX > 0), (c) => c.paddingX, (c) => c.count);
const gutterWide = top1(contWide.filter((c) => typeof c.paddingX === 'number' && c.paddingX > 0), (c) => c.paddingX, (c) => c.count);
const shadows = modeBy(wide.flatMap((c) => c.shadows), (s) => s.value, (s) => s.count).slice(0, 4);
const motionAll = caps.flatMap((c) => c.motion);
const toMs = (d) => (String(d).endsWith('ms') ? parseFloat(d) : parseFloat(d) * 1000);
const durations = modeBy(motionAll, (m) => toMs(m.duration), (m) => m.count).slice(0, 4);
const easing = top1(motionAll, (m) => m.easing, (m) => m.count);

// ---------- status color candidates ----------
const statusPatterns = {
  destructive: /error|danger|negative|critical|destructive|alert-red|fail/i,
  success: /success|positive|valid|ok\b|green/i,
  warning: /warn|attention|caution|pending/i,
  info: /info|notice|informative/i,
};
const status = {};
for (const [role, re] of Object.entries(statusPatterns)) {
  // prefer variables named as text/foreground; names with bg/border/surface describe fills, not the status color itself
  const rank = (k) => (/text|fg|foreground|color$|icon/i.test(k) ? 0 : /bg|background|border|surface|subtle|light/i.test(k) ? 2 : 1);
  const byVar = Object.entries(varColors).filter(([k, v]) => re.test(k) && colorful(opaque(v)) > 0.2).sort((a, b) => rank(a[0]) - rank(b[0])).map(([k, v]) => ({ var: k, hex: v, onPage: contrast(v, pageBg) }));
  status[role] = byVar.slice(0, 4);
}
const hueBand = { destructive: (h) => h <= 12 || h >= 345, success: (h) => h >= 95 && h <= 165, warning: (h) => h >= 30 && h <= 55, info: (h) => h >= 195 && h <= 240 };
const hueCands = {};
for (const [role, f] of Object.entries(hueBand)) hueCands[role] = paletteList.filter((p) => p.colorful > 0.3 && f(p.hsl.h) && !near(p.hex, primaryBtn?.bg, 3)).slice(0, 3).map((p) => ({ hex: p.hex, score: p.score, onPage: contrast(p.hex, pageBg) }));

// ---------- shell ----------
const home = wide[0];
const homeNarrow = narrow.find((c) => c.url === home.url) || narrow[0];
const shell = {
  header: home.shell.header, headerMobile: homeNarrow?.shell.header || null, navs: home.shell.navs, footer: home.shell.footer,
};

// ---------- brand-only candidates: frequent colors not explained by any role above ----------
const explained = [pageBg, pageText.foreground, pageText.mutedForeground, card?.bg, cardText?.foreground, primaryBtn?.bg, primaryBtn?.color, secondaryBtn?.bg, secondaryBtn?.color, fieldInfo?.border, divider, shell.header?.bg, shell.footer?.bg].filter(Boolean);
const unexplained = paletteList.filter((p) => !explained.some((e) => near(e, p.hex, 2))).slice(0, 10);

const analysis = {
  format: 'design-analysis/1', design_system: ds, generatedFrom: caps.map((c) => c.file), viewports: { wide: W, narrow: N },
  pages: [...new Set(caps.map((c) => c.url))],
  theme: { mode: theme, pageBg, bodyBg, textBg, otherToneShare, bandTones: bandTones.slice(0, 8) },
  text: { page: pageText, card: cardText, byBg: Object.fromEntries([...new Set([...bandTones.map((b) => b.bg), ...cardCands.slice(0, 4).map((c) => c.bg)])].slice(0, 10).map((h) => [h, textRoles(h)]).filter(([, v]) => v)) },
  card: card ? { bg: card.bg, radius: card.radius, shadow: card.shadow, count: card.count, tone: card.tone, alternatives: cardCands.slice(1, 4).map((c) => ({ bg: c.bg, radius: c.radius, count: c.count, tone: c.tone })) } : null,
  buttons: { primary: primaryBtn, secondary: secondaryBtn, otherTonePrimary: otherPrimaryBtn, variants: variants.slice(0, 8) },
  field: fieldInfo, divider,
  fonts: { body: bodyFont, display: displayFont, bodyStatus: fontStatus(bodyFont), displayStatus: fontStatus(displayFont), use: fontUse.slice(0, 6), faces: fontFaces, sources },
  typeScale: scale.slice(0, 16), typeScaleNarrow: scaleNarrow.slice(0, 10), headingTags,
  radii: { controls: modeBy(ctrlWide, (k) => k.radius, (k) => k.count).slice(0, 4), fields: fieldInfo ? [fieldInfo.radius] : [], cards: modeBy(cardCands, (c) => c.radius, (c) => c.count).slice(0, 4), all: modeBy(radiiAll, (r) => r.radius, (r) => r.count).slice(0, 8) },
  spacing: { shares: spacingShares, common: modeBy(spacingAll, (s) => s.value, (s) => s.count).slice(0, 12).map((x) => x.value) },
  layout: { maxWidth, gutterNarrow, gutterWide, containers: modeBy(contWide, (c) => `${c.maxWidth}/${c.paddingX}`, (c) => c.count).slice(0, 5) },
  shadows, motion: { durations, easing },
  status: { byVarName: status, byHue: hueCands },
  palette: paletteList.slice(0, 24).map(({ hex, text, surface, control, border, vars, score, colorful: c }) => ({ hex, score, text, surface, control, border, colorful: c, vars: vars.length ? vars : varsFor(hex) })),
  unexplained: unexplained.map((p) => ({ hex: p.hex, score: p.score, vars: p.vars })),
  shell, bands: bandList.map(({ page, tag, top, height, bg, heading, headingTag, cards, buttons, forms, images }) => ({ page, tag, top, height, bg, tone: toneOf(bg), heading, headingTag, cards, buttons, forms, images })),
  cssVars: { colorCount: Object.keys(varColors).length, total: Math.max(...caps.map((c) => c.vars.total)) },
};
// ---------- density (lib/density.mjs; scale in RULES.md) ----------
{
  const withD = (cs) => cs.filter((c) => c.density);
  const pages = withD(caps).map((c) => ({ page: c.file.replace(/\.json$/, ''), width: c.viewport.width, ...densityProfile(c.density, c.viewport.width) }));
  const wideRaw = withD(wide).length ? densityCombine(withD(wide).map((c) => c.density)) : null;
  const narrowRaw = N !== W && withD(narrow).length ? densityCombine(withD(narrow).map((c) => c.density)) : null;
  const wideP = wideRaw ? densityProfile(wideRaw, W) : null;
  const narrowP = narrowRaw ? densityProfile(narrowRaw, N) : null;
  const widePages = pages.filter((p) => p.width === W && p.label);
  const idx = (l) => DENSITY_LABELS.indexOf(l);
  const spread = widePages.length > 1 ? Math.max(...widePages.map((p) => idx(p.label))) - Math.min(...widePages.map((p) => idx(p.label))) : 0;
  analysis.density = wideP ? {
    wide: { width: W, ...wideP, raw: wideRaw, sentence: densitySentence(wideP, wideRaw, W) },
    narrow: narrowP ? { width: N, ...narrowP, raw: narrowRaw, sentence: densitySentence(narrowP, narrowRaw, N) } : null,
    pages, divergent: spread >= 2,
  } : null;
}
writeJSON(exDir(ds, 'analysis.json'), analysis);

// ---------- analysis.md ----------
const sw = (h) => (h ? `\`${h}\`` : '-');
const L = [];
L.push(`# Analysis: ${ds}`, '', `Generated by \`node analysis/scripts/analyze.mjs ${ds}\` from ${caps.length} capture(s): ${caps.map((c) => c.file).join(', ')}. Facts only; roles are assigned in map.mjs.`, '');
L.push(`## Theme`, '', `- Mode: **${theme}** (page background ${sw(pageBg)}; body ${sw(bodyBg)}; background behind most text ${sw(textBg)})`);
L.push(`- Share of page height in the other tone: ${Math.round(otherToneShare * 100)}%${otherToneShare >= 0.15 ? ' (mixed light/dark bands: consider brand light-*/dark-* tones)' : ''}`);
L.push(`- Band backgrounds (by height): ${bandTones.slice(0, 6).map((b) => `${sw(b.bg)} ${b.tone} ${b.height}px`).join(' · ')}`, '');
L.push(`## Text`, '', `| Background | Foreground | Muted foreground |`, `|---|---|---|`);
L.push(`| page ${sw(pageBg)} | ${sw(pageText.foreground)} | ${sw(pageText.mutedForeground)} |`);
if (cardText) L.push(`| card ${sw(card.bg)} | ${sw(cardText.foreground)} | ${sw(cardText.mutedForeground)} |`);
L.push('', `## Buttons`, '', `| Rank | Kind | Background | Text | Border | Radius | Heights | Size/weight | Count | Above fold | Samples |`, `|---|---|---|---|---|---|---|---|---|---|---|`);
variants.slice(0, 8).forEach((v, i) => L.push(`| ${i + 1}${v === primaryBtn ? ' (primary)' : v === secondaryBtn ? ' (secondary)' : ''} | ${v.kind} | ${sw(v.bg)} | ${sw(v.color)} | ${sw(v.border)} | ${v.radius} | ${v.heights.join('/')} | ${v.size}/${v.weight} | ${v.count} | ${v.firstFold ? 'yes' : 'no'} | ${v.samples.join('; ')} |`));
L.push('', `## Surfaces`, '', `- Card: ${card ? `${sw(card.bg)} radius ${card.radius}px, ${card.count}x, ${card.shadow ? 'shadow' : 'no shadow'}` : 'none detected'}`);
for (const c of cardCands.slice(1, 4)) L.push(`- Other repeated surface: ${sw(c.bg)} radius ${c.radius}px, ${c.count}x (${c.tone})`);
L.push(`- Field: ${fieldInfo ? `${fieldInfo.style}, border ${sw(fieldInfo.border)}, radius ${fieldInfo.radius}px, height ${fieldInfo.height}px, bg ${sw(fieldInfo.bg)}` : 'no form fields captured'}`);
L.push(`- Divider border: ${sw(divider)}`, '');
L.push(`## Typography`, '', `- Body font: **${bodyFont}** (${fontStatus(bodyFont)}); display font: **${displayFont}** (${fontStatus(displayFont)})`);
L.push(`- Font sources: ${sources.join('; ') || 'none readable'}`);
L.push(`- Heading tags (most used size, px): ${Object.entries(headingTags).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}`, '');
L.push(`| Size px | Line height | Weight | Tracking | Case | Chars | Tags | Sample |`, `|---|---|---|---|---|---|---|---|`);
for (const s of scale.slice(0, 12)) L.push(`| ${s.size} | ${s.lineHeight ?? 'normal'} | ${s.weight} | ${s.tracking} | ${s.transform} | ${s.chars} | ${s.tags.join(' ')} | ${String(s.sample).replace(/\|/g, '/').slice(0, 40)} |`);
if (N !== W) L.push('', `Mobile (${N}px) sizes: ${scaleNarrow.slice(0, 8).map((s) => `${s.size}px (${s.tags[0]})`).join(', ')}`);
L.push('');
L.push(`## Shape, spacing, layout, motion`, '');
L.push(`- Radii: buttons ${analysis.radii.controls.map((r) => `${r.value}px×${r.weight}`).join(', ') || '-'}; cards ${analysis.radii.cards.map((r) => `${r.value}px×${r.weight}`).join(', ') || '-'}; fields ${fieldInfo?.radius ?? '-'}px`);
L.push(`- Spacing values divisible by 2/4/8: ${spacingShares[2]}/${spacingShares[4]}/${spacingShares[8]}; most common: ${analysis.spacing.common.join(', ')}`);
L.push(`- Container max-width ${maxWidth ?? '-'}px; side padding ${gutterWide ?? '-'}px at ${W}px, ${gutterNarrow ?? '-'}px at ${N}px`);
L.push(`- Shadows: ${shadows.map((s) => `\`${s.value}\` ×${s.weight}`).join('; ') || 'none'}`);
L.push(`- Transitions: ${durations.map((d) => `${d.value}ms×${d.weight}`).join(', ') || 'none'}; easing ${easing ?? '-'}`, '');
if (analysis.density) {
  const D = analysis.density;
  L.push(`## Density`, '', `- Overall: ${D.wide.sentence}`);
  if (D.narrow) L.push(`- Mobile: ${D.narrow.sentence}`);
  if (D.divergent) L.push(`- **Pages differ by 2+ steps**: the site has areas with different density. Consider one portal per area, each with its own Density rules.`);
  L.push('', `| Metric | ${W}px value | Score | ${D.narrow ? `${N}px value | Score |` : ''}`, `|---|---|---|${D.narrow ? '---|---|' : ''}`);
  for (const [name, m] of Object.entries(D.wide.metrics)) { const n = D.narrow?.metrics[name]; L.push(`| ${name} | ${m.value} ${m.unit} | ${m.score ?? 'not scored'} |${D.narrow ? ` ${n ? `${n.value} ${n.unit}` : '-'} | ${n ? n.score ?? 'not scored' : '-'} |` : ''}`); }
  L.push('', `Per page: ${D.pages.map((p) => `${p.page} ${p.label ?? '-'} (${p.score ?? '-'})`).join(' · ')}`, '');
} else L.push(`## Density`, '', `- Not measured: the captures have no \`density\` block (captured before capture.js measured it). Re-capture to get it.`, '');
L.push(`## Status colors`, '');
for (const r of Object.keys(statusPatterns)) L.push(`- ${r}: by CSS variable name ${status[r].map((s) => `${s.var}=${sw(s.hex)}`).join(', ') || '-'}; by hue ${hueCands[r].map((h) => sw(h.hex)).join(', ') || '-'}`);
L.push('', `## Palette (top by usage)`, '', `| Color | Score | Text chars | Surface | Buttons | Borders | CSS variables |`, `|---|---|---|---|---|---|---|`);
for (const p of analysis.palette.slice(0, 16)) L.push(`| ${sw(p.hex)} | ${p.score} | ${p.text} | ${p.surface} | ${p.control} | ${p.border} | ${p.vars.join(' ')} |`);
L.push('', `Not explained by any role (brand-only candidates): ${unexplained.map((p) => sw(p.hex)).join(', ') || 'none'}`, '');
L.push(`## Shell`, '');
const hd = shell.header;
L.push(`- Header: ${hd ? `${hd.position}, ${hd.height}px, bg ${sw(hd.bg)}${hd.backdrop ? `, backdrop ${hd.backdrop}` : ''}; items: ${hd.items.join(' · ')}` : 'no <header> found'}`);
if (shell.headerMobile) L.push(`- Header at ${N}px: ${shell.headerMobile.height}px; items visible: ${shell.headerMobile.items.join(' · ')}`);
for (const n of shell.navs) L.push(`- Nav${n.label ? ` "${n.label}"` : ''}${n.inHeader ? ' (header)' : n.inFooter ? ' (footer)' : ''}: ${n.items.join(' · ')}`);
const ft = shell.footer;
L.push(`- Footer: ${ft ? `bg ${sw(ft.bg)}; headings: ${ft.headings.join(' · ')}; links: ${ft.items.slice(0, 20).join(' · ')}` : 'no <footer> found'}`, '');
L.push(`## Page bands (${W}px)`, '', `| Page | # | Background | Tone | Height | Heading | Cards | Buttons | Forms | Media |`, `|---|---|---|---|---|---|---|---|---|---|`);
let lastPage = null, idx = 0;
for (const b of analysis.bands) { if (b.page !== lastPage) { idx = 0; lastPage = b.page; } idx++; L.push(`| ${b.page} | ${idx} | ${sw(b.bg)} | ${b.tone} | ${b.height} | ${b.headingTag ? `${b.headingTag}: ` : ''}${(b.heading || '').replace(/\|/g, '/')} | ${b.cards} | ${b.buttons} | ${b.forms} | ${b.images} |`); }
writeFile(exDir(ds, 'analysis.md'), L.join('\n') + '\n');
console.log(`wrote ${path.relative(ROOT, exDir(ds, 'analysis.json'))} and analysis.md (${theme} theme, primary button ${primaryBtn?.bg ?? 'none'}, ${scale.length} type sizes).`);
console.log(`Next: node analysis/scripts/map.mjs ${ds}`);
