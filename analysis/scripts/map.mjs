#!/usr/bin/env node
// Step 5 (automatic), re-run in step 6 after the decisions: maps the analysis onto the token contract.
// Reads  _extraction/analysis.json and, if present, _extraction/decisions.json (choices made in step 6)
// Writes _extraction/tokens.draft.json   tokens in contract names (DTCG), decisions applied
//        _extraction/mapping.json        one trace record per token: value, origin, confidence, evidence
//        _extraction/decisions.json      open questions with options and a default (choices are kept on re-run)
//        _extraction/decisions.md        the same, readable
//        _extraction/ASSUMPTIONS.draft.md  the "value sources" table for design-systems/<ds>/ASSUMPTIONS.md
// Usage: node analysis/scripts/map.mjs <ds>
// Every rule is listed in analysis/RULES.md (section "map"). A decision with no default and no choice leaves a
// {{DECISION_<id>}} placeholder, so the build fails until someone answers it.
import fs from 'node:fs';
import path from 'node:path';
import { args, dsId, exDir, fail, readJSON, writeJSON, writeFile, needIntake, today, ROOT, P } from './lib/common.mjs';
import { opaque, over, luminance, contrast, mix, colorful, fixContrast, deltaE, parse, toHex } from './lib/color.mjs';

const { pos } = args();
const ds = dsId(pos, 'map.mjs');
const intake = needIntake(ds);
const aFile = exDir(ds, 'analysis.json');
if (!fs.existsSync(aFile)) fail(`missing analysis.json. Run: node analysis/scripts/analyze.mjs ${ds}`);
const A = readJSON(aFile);
const dFile = exDir(ds, 'decisions.json');
const previous = fs.existsSync(dFile) ? Object.fromEntries(readJSON(dFile).decisions.map((d) => [d.id, d])) : {};

const records = new Map(); // token path -> { value, $type, origin, confidence, evidence, description }
const decisions = [];
const set = (token, $type, value, origin, confidence, evidence, description) => records.set(token, { token, $type, value, origin, confidence, evidence, description });
const decide = (d) => {
  const prev = previous[d.id];
  const dec = { ...d, choice: prev?.choice ?? null, value: prev?.value ?? null, note: prev?.note ?? '' };
  decisions.push(dec);
  const opt = dec.options.find((o) => o.id === (dec.choice ?? dec.default));
  if (!opt) return { resolved: false, placeholder: `{{DECISION_${dec.id}}}` };
  const value = opt.needsValue ? dec.value : opt.value;
  if (opt.needsValue && (value === null || value === undefined || value === '')) return { resolved: false, placeholder: `{{DECISION_${dec.id}}}` };
  return { resolved: true, option: opt.id, value, byChoice: dec.choice !== null };
};
const hexOk = (v) => typeof v === 'string' && /^#[0-9A-F]{6,8}$/i.test(v);
const near = (a, b, tol = 1.5) => a && b && deltaE(a, b) <= tol;
const rem = (px) => `${Math.round((px / 16) * 10000) / 10000}rem`;
const dark = A.theme.mode === 'dark';
const bg = A.theme.pageBg;
const fgFallback = dark ? '#FFFFFF' : '#111111';

// ---------- colors ----------
set('color.background', 'color', bg, 'observed', 'high', `page background (body ${A.theme.bodyBg ?? 'transparent'}; most text sits on ${A.theme.textBg})`, 'Page background');
const fg = A.text.page.foreground || fgFallback;
set('color.foreground', 'color', fg, A.text.page.foreground ? 'observed' : 'assumption', A.text.page.foreground ? 'high' : 'low', 'most used heading/strong text color on the page background', 'Main text');

if (A.card) set('color.card', 'color', A.card.bg, 'observed', A.card.count >= 3 ? 'high' : 'medium', `repeated surface: ${A.card.count}x, radius ${A.card.radius}px`, 'Raised surfaces (cards)');
else set('color.card', 'color', dark ? mix(bg, '#FFFFFF', 0.05) : '#FFFFFF', 'derived', 'low', 'no repeated card surface found; 5% lighter than the background (dark) or white (light)');
const cardFg = A.text.card?.foreground || fg;
set('color.card-foreground', 'color', cardFg, A.text.card?.foreground ? 'observed' : 'derived', A.text.card?.foreground ? 'high' : 'medium', A.text.card?.foreground ? 'heading color on the card background' : 'same as foreground');
set('color.popover', 'color', records.get('color.card').value, 'derived', 'medium', 'menus are not opened during capture; same as card');
set('color.popover-foreground', 'color', cardFg, 'derived', 'medium', 'same as card-foreground');

const pb = A.buttons.primary;
if (pb) {
  set('color.primary', 'color', opaque(pb.bg), 'observed', pb.count >= 2 || pb.firstFold ? 'high' : 'medium', `highest-ranked filled button: ${pb.count}x${pb.firstFold ? ', above the fold' : ''} (${pb.samples.slice(0, 3).join('; ')})`, 'Main CTA');
  set('color.primary-foreground', 'color', pb.color || fg, 'observed', 'high', 'text color of the primary button');
} else {
  const r = decide({ id: 'primary-color', token: 'color.primary', question: 'No filled button was found. Which color is the main call to action?', evidence: `palette: ${A.palette.filter((p) => p.colorful > 0.3).slice(0, 4).map((p) => p.hex).join(', ')}`, options: [{ id: 'value', label: 'Use this hex', needsValue: true }], default: null });
  set('color.primary', 'color', r.resolved ? r.value : r.placeholder, 'decision', 'medium', 'no filled button captured');
  set('color.primary-foreground', 'color', '#FFFFFF', 'assumption', 'low', 'no primary button captured');
}
const sb = A.buttons.secondary;
if (sb && sb.kind === 'filled') {
  set('color.secondary', 'color', opaque(sb.bg), 'observed', 'high', `second filled button style: ${sb.count}x (${sb.samples.slice(0, 3).join('; ')})`, 'Secondary action');
  set('color.secondary-foreground', 'color', sb.color || fg, 'observed', 'high', 'text color of the secondary button');
} else {
  set('color.secondary', 'color', mix(bg, fg, dark ? 0.08 : 0.05), 'derived', 'low', sb ? `secondary button is ${sb.kind} (border ${sb.border}); quiet fill derived from background + 8% foreground` : 'no second button style; background + 8% foreground');
  set('color.secondary-foreground', 'color', fg, 'derived', 'medium', 'same as foreground');
}
const sameTone = (h) => (luminance(over(h, bg)) < 0.18) === dark;
const quiet = [sb?.kind === 'filled' && colorful(opaque(sb.bg)) < 0.12 ? opaque(sb.bg) : null, ...(A.card?.alternatives || []).filter((c) => sameTone(c.bg)).map((c) => c.bg)].find((h) => h && !near(h, bg, 1));
const cardV = records.get('color.card').value;
const mutedFallback = near(cardV, bg, 1) ? mix(bg, fg, dark ? 0.08 : 0.04) : cardV;
set('color.muted', 'color', quiet || mutedFallback, quiet ? 'observed' : 'derived', quiet ? 'medium' : 'low', quiet ? 'quiet neutral fill seen on the site (secondary button or repeated surface)' : mutedFallback === cardV ? 'no quiet fill found; same as card' : 'no quiet fill and the card equals the background; background + 8% (dark) / 4% (light) foreground');
const mf = A.text.page.mutedForeground || A.text.card?.mutedForeground;
set('color.muted-foreground', 'color', mf || mix(fg, bg, 0.3), mf ? 'observed' : 'derived', mf ? 'high' : 'low', mf ? 'most used non-heading neutral text color on the page/card background' : 'foreground mixed 30% into the background');
set('color.accent', 'color', mix(bg, fg, dark ? 0.12 : 0.06), 'derived', 'low', 'hover is not captured; background + 12% (dark) / 6% (light) foreground', 'Hover/selection in lists and menus');
set('color.accent-foreground', 'color', fg, 'derived', 'medium', 'same as foreground');

const destr = A.status.byVarName.destructive[0] || null;
const destrHue = A.status.byHue.destructive[0] || null;
if (destr) set('color.destructive', 'color', destr.hex, 'observed', 'medium', `CSS variable ${destr.var}`);
else {
  const r = decide({ id: 'destructive', token: 'color.destructive', question: 'No error color found by CSS variable name. Which one marks errors?', evidence: destrHue ? `red found in the palette: ${destrHue.hex}` : 'no red in the captured palette',
    options: [...(destrHue ? [{ id: 'palette', label: `Use the red seen on the site ${destrHue.hex}`, value: destrHue.hex }] : []), { id: 'default', label: `Use a neutral default ${dark ? '#F87171' : '#DC2626'}`, value: dark ? '#F87171' : '#DC2626' }, { id: 'value', label: 'Use this hex', needsValue: true }],
    default: destrHue ? 'palette' : 'default' });
  set('color.destructive', 'color', r.resolved ? r.value : r.placeholder, r.byChoice ? 'decision' : destrHue ? 'observed' : 'assumption', destrHue ? 'medium' : 'low', destrHue ? 'red hue in the palette (role assumed)' : 'default, the site shows no error color');
}
const divider = A.divider || A.field?.border;
set('color.border', 'color', divider || mix(bg, fg, 0.15), divider ? 'observed' : 'derived', divider ? (A.divider ? 'high' : 'medium') : 'low', A.divider ? 'most used 1-2px border that is not a field or button border' : A.field?.border ? 'only field borders seen' : 'background + 15% foreground');
set('color.input', 'color', A.field?.border || records.get('color.border').value, A.field?.border ? 'observed' : 'derived', A.field?.border ? 'high' : 'low', A.field ? `${A.field.style} field border (${A.field.count} field(s))` : 'no form field captured; same as border');
set('color.ring', 'color', records.get('color.primary').value, 'derived', 'medium', 'focus ring = primary (focus styles are not captured)');

for (const role of ['success', 'warning', 'info']) {
  const v = A.status.byVarName[role][0];
  if (v) set(`color.${role}`, 'color', v.hex, 'observed', 'medium', `CSS variable ${v.var}`);
  else if (A.status.byHue[role][0]) {
    const h = A.status.byHue[role][0];
    const r = decide({ id: role, token: `color.${role}`, question: `Is ${h.hex} the ${role} color? (found by hue only)`, evidence: `${h.hex} used on the site, ${h.onPage}:1 on the background`, options: [{ id: 'yes', label: `Yes, use ${h.hex}`, value: h.hex }, { id: 'no', label: 'No, leave the optional slot out', value: null }], default: 'no' });
    if (r.resolved && r.value) set(`color.${role}`, 'color', r.value, 'decision', 'medium', 'hue match confirmed in decisions.json');
  }
}

// brand-only: shell colors that differ from the base roles
const hd = A.shell.header, ft = A.shell.footer;
if (hd?.bg && !near(hd.bg, bg, 1)) set('brand.color.header', 'color', hd.bg, 'observed', 'high', `header background (${hd.position}${hd.backdrop ? `, backdrop ${hd.backdrop}` : ''})`, 'Header bar background');
if (ft?.bg && !near(ft.bg, bg, 1)) set('brand.color.footer', 'color', ft.bg, 'observed', 'high', 'footer background', 'Footer background');

// mixed tones: the other tone gets brand.color.<tone>-* so a Surface/band component can remap it
if (A.theme.otherToneShare >= 0.15) {
  const other = dark ? 'light' : 'dark';
  const band = A.theme.bandTones.find((b) => b.tone === other);
  if (band) {
    const r = decide({ id: `${other}-bands`, question: `${Math.round(A.theme.otherToneShare * 100)}% of the page height uses ${other} bands (${band.bg}). Add brand.color.${other}-* tokens for them?`, evidence: `band backgrounds: ${A.theme.bandTones.map((b) => `${b.bg} ${b.tone}`).join(', ')}`, options: [{ id: 'yes', label: `Yes, add brand.color.${other}-* (needs a Surface/band component)`, value: true }, { id: 'no', label: 'No, treat them as one-off sections', value: false }], default: 'yes' });
    if (r.resolved && r.value) {
      set(`brand.color.${other}-background`, 'color', band.bg, 'observed', 'high', `${other} band background`);
      const tb = A.text.byBg[band.bg];
      if (tb?.foreground) set(`brand.color.${other}-foreground`, 'color', tb.foreground, 'observed', 'high', `heading text on the ${other} bands`);
      else set(`brand.color.${other}-foreground`, 'color', other === 'light' ? '#111111' : '#FFFFFF', 'assumption', 'low', `no text measured on the ${other} bands`);
      const cardOther = (A.card?.alternatives || []).find((c) => c.tone === other);
      if (cardOther) set(`brand.color.${other}-card`, 'color', cardOther.bg, 'observed', 'high', `repeated surface inside ${other} bands (${cardOther.count}x)`);
      const tc = cardOther ? A.text.byBg[cardOther.bg] : null;
      const mOther = tb?.mutedForeground || tc?.mutedForeground;
      if (mOther) set(`brand.color.${other}-muted-foreground`, 'color', mOther, 'observed', 'high', `supporting text on the ${other} bands/cards`);
      // the rest of the other-tone set is derived with the same rules as the main theme, so a Surface/band component
      // can remap every role it needs (accent, border, input, status) without hand-picked values
      const oBg = band.bg, oFg = records.get(`brand.color.${other}-foreground`).value, oDark = other === 'dark';
      set(`brand.color.${other}-accent`, 'color', mix(oBg, oFg, oDark ? 0.12 : 0.06), 'derived', 'low', `${other} background + ${oDark ? 12 : 6}% foreground (same rule as color.accent)`);
      const oBorder = mix(oBg, oFg, oDark ? 0.15 : 0.2);
      set(`brand.color.${other}-border`, 'color', oBorder, 'derived', 'low', `${other} background + ${oDark ? 15 : 20}% foreground`);
      set(`brand.color.${other}-input`, 'color', contrast(oBorder, oBg) >= 3 ? oBorder : fixContrast(oBorder, oBg, 3), 'derived', 'low', `${other} border, darkened/lightened to 3:1 (WCAG non-text contrast) for field outlines`);
      const op = A.buttons.otherTonePrimary;
      if (op && !near(opaque(op.bg), records.get('color.primary').value, 3)) {
        set(`brand.color.${other}-primary`, 'color', opaque(op.bg), 'observed', 'high', `filled button on ${other} bands (${op.samples.slice(0, 2).join('; ')})`);
        set(`brand.color.${other}-primary-foreground`, 'color', op.color || bg, 'observed', 'high', `text of that button`);
      }
      for (const st of ['destructive', 'success', 'warning', 'info']) {
        const base = records.get(`color.${st}`)?.value;
        if (!hexOk(base) || contrast(base, oBg) >= 4.5) continue;
        set(`brand.color.${other}-${st}`, 'color', fixContrast(base, oBg, 4.5), 'derived', 'medium', `color.${st} ${base} is ${contrast(base, oBg)}:1 on ${oBg}; same hue at 4.5:1`);
      }
    }
  }
}

// ---------- fonts ----------
// generic fallback by the family name (the capture keeps the first family only)
const genericOf = (n) => (/mono|code|courier|consol/i.test(n || '') ? 'monospace' : /sans/i.test(n || '') ? 'sans-serif'
  : /serif|georgia|times|garamond|baskerville|caslon|didot|bodoni|cambria|minion|merriweather|lora|playfair|tiempos|charter|palatino|book antiqua|libre|crimson|spectral|newsreader|fraunces/i.test(n || '') ? 'serif' : 'sans-serif');
for (const [role, name, status] of [['display', A.fonts.display, A.fonts.displayStatus], ['body', A.fonts.body, A.fonts.bodyStatus]]) {
  if (/^(open|system)/.test(status)) { set(`font.${role}`, 'fontFamily', [name, genericOf(name)], 'observed', 'high', `${status}`); continue; }
  const r = decide({ id: `font-${role}`, token: `font.${role}`, question: `The ${role} font "${name}" is ${status}. Keep it or use an open substitute?`, evidence: `font sources: ${A.fonts.sources.slice(0, 3).join('; ') || 'none readable'}`, options: [{ id: 'keep', label: `Keep "${name}" (the app loads it under its own license)`, value: name }, { id: 'substitute', label: 'Use this open font instead (e.g. a Google Fonts look-alike)', needsValue: true }], default: null });
  set(`font.${role}`, 'fontFamily', [r.resolved ? r.value : r.placeholder, genericOf(r.resolved ? r.value : name)], r.option === 'substitute' ? 'decision (substitute)' : 'decision', r.option === 'substitute' ? 'medium' : 'high', `site font "${name}" (${status})`);
}

// ---------- type scale ----------
const scale = A.typeScale.filter((s) => s.chars >= 8);
const pick = (size) => scale.find((s) => s.size === size) || null;
const bodyBase = [...scale].filter((s) => s.size >= 13 && s.size <= 20 && s.headingChars < s.chars / 2).sort((a, b) => b.chars - a.chars)[0] || { size: 16, lineHeight: 24, weight: 400, tracking: 0, transform: 'none' };
const bodyEntry = bodyBase.running ? { ...bodyBase, ...Object.fromEntries(Object.entries(bodyBase.running).filter(([, v]) => v !== null)) } : bodyBase;
const bodySize = bodyEntry.size;
// caption: the small size used by the most elements (not the most characters: one legal block must not win)
const captionEntry = [...scale].filter((s) => s.size < bodySize && s.size >= 11).sort((a, b) => (b.staticCount ?? b.count) - (a.staticCount ?? a.count))[0] || null;
const bigger = scale.filter((s) => s.size > bodySize).map((s) => s.size); // desc
const ht = A.headingTags;
const chosen = {};
const below = (lim) => bigger.find((x) => x < lim);
// display-xl exists only when the h1 is larger than the h2; when they match, that size is "display" and display-xl is asked
const h1Bigger = ht.h1 && ht.h1 > bodySize && (!ht.h2 || ht.h1 > ht.h2);
if (h1Bigger) chosen['display-xl'] = { size: ht.h1, how: 'most used h1 size (larger than h2)' };
else if (!ht.h1 && !ht.h2 && bigger[0]) chosen['display-xl'] = { size: bigger[0], how: 'largest text size (no h1/h2 found)' };
else chosen['display-xl'] = null;
const dx = chosen['display-xl']?.size ?? Infinity;
const h2ish = ht.h2 || ht.h1;
chosen.display = h2ish && h2ish < dx && h2ish > bodySize ? { size: h2ish, how: ht.h1 === ht.h2 ? 'h1 and h2 share this size' : 'most used h2 size' } : below(dx) ? { size: below(dx), how: 'next size below display-xl' } : null;
const dd = chosen.display?.size ?? (dx === Infinity ? bodySize * 2 : dx);
chosen.heading = ht.h3 && ht.h3 < dd && ht.h3 > bodySize ? { size: ht.h3, how: 'most used h3 size' } : below(dd) ? { size: below(dd), how: 'next size below display' } : null;
const hh = chosen.heading?.size ?? dd;
chosen.subheading = below(hh) && below(hh) > bodySize ? { size: below(hh), how: 'next size below heading' } : null;
const ratioDefaults = { 'display-xl': 1.5, display: 1.333, heading: 1.25, subheading: 1.125 };
const roleProps = (role, entry, sizePx, how, origin, confidence) => {
  const e = entry || {};
  const lh = typeof e.lineHeight === 'number' ? Math.round((e.lineHeight / sizePx) * 1000) / 1000 : role.startsWith('display') ? 1.15 : 1.5;
  const tr = typeof e.tracking === 'number' ? Math.round((e.tracking / sizePx) * 1000) / 1000 : 0;
  const w = Number(e.weight) || (role.startsWith('display') || role === 'heading' ? 700 : 400);
  set(`type.${role}.size`, 'dimension', rem(sizePx), origin, confidence, `${sizePx}px: ${how}`);
  set(`type.${role}.line-height`, 'number', lh, entry && typeof e.lineHeight === 'number' ? origin : 'assumption', entry ? confidence : 'low', entry ? `${e.lineHeight}px / ${sizePx}px` : 'default');
  set(`type.${role}.tracking`, 'dimension', `${tr}em`, entry ? origin : 'assumption', entry ? confidence : 'low', entry ? `${e.tracking}px letter-spacing` : 'default');
  set(`type.${role}.weight`, 'fontWeight', w, entry ? origin : 'assumption', entry ? confidence : 'low', entry ? 'most used weight at this size' : 'default');
  if (e.transform && e.transform !== 'none') set(`type.${role}.case`, 'string', e.transform === 'uppercase' ? 'uppercase' : 'none', origin, confidence, `text-transform ${e.transform}`);
};
let prevSize = null;
for (const role of ['display-xl', 'display', 'heading', 'subheading']) {
  const c = chosen[role];
  if (c) { roleProps(role, pick(c.size), c.size, c.how, 'observed', 'high'); prevSize = c.size; continue; }
  // missing level: derive from the next level and ask
  const base = role === 'display-xl' ? (chosen.display?.size ?? bodySize * 2) : (prevSize === Infinity || prevSize === null ? bodySize * 2 : prevSize) / 1.25;
  const derived = role === 'display-xl' ? Math.round(base * ratioDefaults[role] / 4) * 4 : Math.max(bodySize + 2, Math.round(base / 2) * 2);
  const r = decide({ id: `type-${role}`, token: `type.${role}.size`, question: `Only ${bigger.length} text size(s) above body were measured, so "${role}" has no size of its own. Accept ${derived}px?`, evidence: `measured sizes above body: ${bigger.join(', ') || 'none'}px; heading tags ${JSON.stringify(ht)}`, options: [{ id: 'derived', label: `Accept ${derived}px (derived)`, value: derived }, { id: 'value', label: 'Use this size in px', needsValue: true }], default: 'derived' });
  const size = r.resolved ? Number(r.value) : derived;
  const ref = pick(chosen.display?.size) || pick(chosen.heading?.size) || null;
  roleProps(role, ref ? { ...ref, lineHeight: typeof ref.lineHeight === 'number' ? Math.round((ref.lineHeight / ref.size) * size) : ref.lineHeight, tracking: typeof ref.tracking === 'number' ? (ref.tracking / ref.size) * size : 0 } : null, size, `derived (${r.byChoice ? 'decision' : 'default'})`, 'assumption', 'low');
  prevSize = size;
}
roleProps('body', bodyEntry, bodySize, bodyBase.running ? 'size with the most running text; style of its paragraphs' : 'size with the most running text', 'observed', 'high');
if (captionEntry) roleProps('caption', captionEntry, captionEntry.size, 'most used size below body (links and buttons not counted)', 'observed', 'high');
else roleProps('caption', null, Math.max(12, bodySize - 2), 'no smaller size seen; body - 2px', 'assumption', 'low');

// ---------- radius, space, layout, shadow, motion ----------
const pill = (r, h) => (typeof r === 'number' && h && r >= h / 2 - 1 ? '9999px' : `${r}px`);
if (pb) set('radius.control', 'dimension', pill(pb.radius, Math.min(...pb.heights)), 'observed', 'high', `primary button radius ${pb.radius}px at ${pb.heights.join('/')}px tall`);
else set('radius.control', 'dimension', `${A.radii.controls[0]?.value ?? 8}px`, A.radii.controls[0] ? 'observed' : 'assumption', 'medium', 'most used button radius');
const baseR = A.field?.radius ?? A.radii.all.find((r) => r.value > 0 && r.value < 9999 && r.value < 40)?.value;
set('radius.base', 'dimension', `${baseR ?? 8}px`, baseR !== undefined ? 'observed' : 'assumption', A.field ? 'high' : 'medium', A.field ? 'text field radius' : 'most used small radius');
// no card seen: follow the site's own corner style (a square site keeps square cards) instead of a fixed 12px
const cardR = A.card?.radius ?? A.radii.cards[0]?.value;
set('radius.card', 'dimension', `${cardR ?? baseR ?? 12}px`, cardR !== undefined ? 'observed' : 'derived', cardR !== undefined ? 'high' : 'low', cardR !== undefined ? (A.card ? `card surface radius (${A.card.count}x)` : 'most used card-sized radius') : baseR !== undefined ? 'no card seen; same as radius.base' : 'no card or field radius seen; default');

const sh = A.spacing.shares;
set('space.unit', 'dimension', sh[4] >= 0.6 ? '4px' : sh[2] >= 0.6 ? '2px' : '4px', sh[4] >= 0.6 || sh[2] >= 0.6 ? 'observed' : 'assumption', sh[4] >= 0.8 ? 'high' : 'medium', `${Math.round(sh[4] * 100)}% of paddings/gaps are multiples of 4px`);
if (A.layout.maxWidth) set('layout.max-width', 'dimension', `${A.layout.maxWidth}px`, 'observed', 'high', 'most frequent container max-width');
const gut = A.layout.gutterNarrow ?? A.layout.gutterWide;
if (gut) set('layout.gutter', 'dimension', `${gut}px`, 'observed', 'medium', `container side padding (${A.layout.gutterNarrow ?? '-'}px mobile, ${A.layout.gutterWide ?? '-'}px desktop)`);

// computed box-shadow "rgba(...) 0px 2px 4px 0px, ..." -> "0 2px 4px 0 #RRGGBBAA, ..."
const cssShadow = (v) => v.split(/,(?![^(]*\))/).map((layer) => {
  const col = (layer.match(/(rgba?\([^)]*\)|#[0-9a-f]{3,8})/i) || [])[0];
  const lens = layer.replace(col || '', '').trim().split(/\s+/).filter((x) => /^-?[\d.]+px$|^0$/.test(x)).map((x) => (parseFloat(x) === 0 ? '0' : x));
  let hex = '#00000026';
  if (col?.startsWith('rgb')) { const n = col.match(/[\d.]+/g).map(Number); hex = toHex({ r: n[0], g: n[1], b: n[2], a: n[3] ?? 1 }); }
  else if (col) hex = col.toUpperCase();
  return `${lens.join(' ')} ${hex}`.trim();
}).join(', ');
const blur = (v) => Math.max(...[...v.matchAll(/(-?[\d.]+)px/g)].map((m) => Math.abs(parseFloat(m[1]))), 0);
const shadows = A.shadows.filter((s) => !/inset/.test(s.value)).map((s) => s.value).sort((a, b) => blur(a) - blur(b));
if (shadows[0]) set('shadow.sm', 'shadow', cssShadow(shadows[0]), 'observed', 'medium', 'smallest common box-shadow');
if (shadows[1]) set('shadow.md', 'shadow', cssShadow(shadows[shadows.length - 1]), 'observed', 'medium', 'largest common box-shadow');

const ds_ = A.motion.durations.map((d) => d.value).filter((v) => v > 0 && v <= 1000).sort((a, b) => a - b);
set('motion.duration-fast', 'duration', `${ds_[0] ?? 150}ms`, ds_[0] ? 'observed' : 'assumption', ds_[0] ? 'medium' : 'low', ds_[0] ? 'shortest common transition' : 'default');
set('motion.duration-base', 'duration', `${ds_[1] ?? Math.round((ds_[0] ?? 150) * 1.6 / 10) * 10}ms`, ds_[1] ? 'observed' : 'assumption', ds_[1] ? 'medium' : 'low', ds_[1] ? 'second common transition' : 'fast x 1.6');
const easings = { ease: [0.25, 0.1, 0.25, 1], 'ease-in-out': [0.42, 0, 0.58, 1], 'ease-out': [0, 0, 0.58, 1], 'ease-in': [0.42, 0, 1, 1], linear: [0, 0, 1, 1] };
const e = A.motion.easing;
const bez = e?.startsWith('cubic-bezier') ? e.match(/-?[\d.]+/g).map(Number) : easings[e];
set('motion.ease-standard', 'cubicBezier', bez || [0.4, 0, 0.2, 1], bez ? 'observed' : 'assumption', bez ? 'medium' : 'low', bez ? `most used timing function ${e}` : 'default');

// ---------- contrast checks (decisions) ----------
const pairs = [
  ['color.primary-foreground', 'color.primary'], ['color.secondary-foreground', 'color.secondary'], ['color.foreground', 'color.background'],
  ['color.muted-foreground', 'color.background'], ['color.muted-foreground', 'color.card'], ['color.card-foreground', 'color.card'],
  ['color.destructive', 'color.background'],
];
const val = (t) => records.get(t)?.value;
const contrastReport = [];
for (const [f, b] of pairs) {
  const fv = val(f), bv = val(b);
  if (!hexOk(fv) || !hexOk(bv)) continue;
  const ratio = contrast(fv, bv);
  contrastReport.push({ fg: f, bg: b, ratio });
  if (ratio >= 4.5) continue;
  const fix = fixContrast(fv, bv, 4.5);
  const r = decide({ id: `contrast-${f.split('.')[1]}-on-${b.split('.')[1]}`, token: f, question: `${f} ${fv} on ${b} ${bv} is ${ratio}:1 (below 4.5:1). Adjust it?`, evidence: 'WCAG AA for body text', options: [{ id: 'fix', label: `Use ${fix} (same hue, reaches 4.5:1)`, value: fix }, { id: 'keep', label: `Keep ${fv} (only for large text / non-text)`, value: fv }], default: 'fix' });
  if (r.resolved && r.value !== fv) { const rec = records.get(f); set(f, rec.$type, r.value, 'adjusted', 'high', `${rec.evidence}; adjusted from ${fv} (${ratio}:1) for contrast`, rec.description); }
}

// ---------- unexplained colors -> brand candidates ----------
for (const u of A.unexplained.slice(0, 6)) {
  if ([...records.values()].some((r) => typeof r.value === 'string' && hexOk(r.value) && near(r.value, u.hex, 2))) continue;
  decide({ id: `brand-${u.hex.slice(1).toLowerCase()}`, question: `${u.hex} is used on the site (score ${u.score}${u.vars.length ? `, CSS var ${u.vars.join(' ')}` : ''}) but maps to no role. Add it as a brand-only token?`, evidence: 'see the palette table in analysis.md', options: [{ id: 'ignore', label: 'Ignore it (decorative or one-off)', value: null }, { id: 'add', label: 'Add as brand.color.<name>: write the name in "value"', needsValue: true }], default: 'ignore' });
}
for (const d of decisions.filter((d) => d.id.startsWith('brand-'))) {
  const choice = d.choice ?? d.default;
  if (choice === 'add' && d.value) set(`brand.color.${String(d.value).replace(/^brand\.color\./, '')}`, 'color', `#${d.id.slice(6).toUpperCase()}`, 'observed', 'medium', `palette color named in decisions.json (${d.note || 'no note'})`);
}

// ---------- write tokens.draft.json ----------
const tokens = { $description: `Design system: ${intake.name}. DRAFT generated by analysis/scripts/map.mjs on ${today()} from ${A.pages.join(', ')}. Values traced in _extraction/mapping.json.` };
const put = (pathStr, leaf) => { const parts = pathStr.split('.'); let o = tokens; for (const p of parts.slice(0, -1)) o = o[p] ??= {}; o[parts[parts.length - 1]] = leaf; };
const order = ['color', 'font', 'radius', 'type', 'space', 'shadow', 'layout', 'motion', 'brand'];
const sorted = [...records.values()].sort((a, b) => order.indexOf(a.token.split('.')[0]) - order.indexOf(b.token.split('.')[0]));
for (const r of sorted) put(r.token, { $type: r.$type, $value: r.value, ...(r.description ? { $description: r.description } : {}) });
writeJSON(exDir(ds, 'tokens.draft.json'), tokens);
writeJSON(exDir(ds, 'mapping.json'), { format: 'design-mapping/1', generated: today(), tokens: sorted.map(({ token, value, origin, confidence, evidence }) => ({ token, value, origin, confidence, evidence })), contrast: contrastReport });

// ---------- decisions ----------
const open = decisions.filter((d) => d.choice === null);
writeJSON(dFile, { $comment: 'Step 6: for each decision set "choice" to an option id (and "value" when the option needs one), optionally a "note". Then re-run node analysis/scripts/map.mjs <ds>. A null choice uses "default"; a null default blocks the build.', decisions });
const D = [`# Decisions: ${ds}`, '', `Generated by \`node analysis/scripts/map.mjs ${ds}\`. Answer them in **decisions.json** (\`choice\`, \`value\`, \`note\`), then re-run map.mjs. ${decisions.length} decision(s), ${open.length} without an explicit choice, ${decisions.filter((d) => d.choice === null && d.default === null).length} blocking (no default).`, ''];
for (const d of decisions) {
  D.push(`## ${d.id}${d.choice === null && d.default === null ? ' (BLOCKING)' : ''}`, '', d.question, '', `Evidence: ${d.evidence}`, '');
  for (const o of d.options) D.push(`- \`${o.id}\`: ${o.label}${o.id === d.default ? ' **(default)**' : ''}${o.id === d.choice ? ' **(chosen)**' : ''}`);
  if (d.value !== null) D.push('', `Value: \`${d.value}\``);
  D.push('');
}
writeFile(exDir(ds, 'decisions.md'), D.join('\n'));

// ---------- ASSUMPTIONS.draft.md ----------
const conf = { high: 0, medium: 0, low: 0 };
for (const r of sorted) conf[r.confidence] = (conf[r.confidence] || 0) + 1;
const fmt = (v) => (Array.isArray(v) ? v.join(', ') : String(v));
const AS = [`# Value sources: ${intake.name}`, '', '<!-- Not copied into the built harness. Generated by analysis/scripts/map.mjs; edit freely after scaffold. -->', '',
  `**Brand status:** approximate`, `**Main source:** ${intake.source ? `the public site ${intake.source}` : `the rendered pages of the repository ${intake.repo}`} (${A.pages.length} page(s): ${A.pages.join(', ')}), captured at ${A.viewports.wide}px and ${A.viewports.narrow}px with analysis/scripts/capture.js on ${today()}.`,
  `**Reviewed by:** nobody yet (generated by the extraction pipeline on ${today()})`, '',
  `Origins: **observed** = measured on a real element or CSS variable; **derived** = computed from observed values by a fixed rule (analysis/RULES.md); **adjusted** = observed, then changed for contrast; **decision** = chosen in _extraction/decisions.json; **assumption** = default, not seen on the site. Confidence: ${conf.high} high, ${conf.medium} medium, ${conf.low} low.`, '',
  '| Token / rule | Value | Origin | Confidence | Evidence |', '|---|---|---|---|---|'];
for (const r of sorted) AS.push(`| \`${r.token}\` | ${fmt(r.value)} | ${r.origin} | ${r.confidence} | ${String(r.evidence).replace(/\|/g, '/')} |`);
AS.push('', `Contrast: ${contrastReport.map((c) => `${c.fg.split('.')[1]} on ${c.bg.split('.')[1]} ${c.ratio}:1`).join('; ')}.`, '', '## Asset substitutions', '', '| Brand asset | Used in the harness | Reason |', '|---|---|---|',
  '| Logo | Brand name as text in `font.display` | Trademark; the owner swaps the real file in |', '| Photography | `bg-muted` block with `alt` | Image rights |');
if (decisions.some((d) => d.id.startsWith('font-') && (d.choice ?? d.default) === 'substitute')) AS.push(`| Site font | ${val('font.display')?.[0]} | Proprietary font |`);
writeFile(exDir(ds, 'ASSUMPTIONS.draft.md'), AS.join('\n') + '\n');

const blocking = decisions.filter((d) => d.choice === null && d.default === null);
console.log(`wrote tokens.draft.json (${sorted.length} tokens: ${conf.high} high, ${conf.medium} medium, ${conf.low} low), mapping.json, ASSUMPTIONS.draft.md`);
console.log(`decisions: ${decisions.length} (${blocking.length} blocking${blocking.length ? ': ' + blocking.map((d) => d.id).join(', ') : ''}) -> ${path.relative(ROOT, exDir(ds, 'decisions.md'))}`);
console.log(blocking.length ? `Next: answer the blocking decisions in decisions.json, then re-run map.mjs (step 6, analysis/steps/06-interpret.md)` : `Next: step 6 (LLM interpretation, analysis/steps/06-interpret.md), then node analysis/scripts/report.mjs ${ds}`);
