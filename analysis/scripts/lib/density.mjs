// Density profile from the captures' `density` blocks (capture.js). Fixed, absolute scale (analysis/RULES.md, "density"):
// thresholds are general UI rules of thumb, never calibrated on another design system's data.
// Each metric scores 1 (airy) .. 4 (dense); the page score is the mean of the metrics it has.
export const LABELS = ['airy', 'comfortable', 'compact', 'dense'];
// [metric, path in the density block, unit, direction, cut points between airy|comfortable|compact|dense, kind]
// direction 'up' = a larger value is denser (more content); 'down' = a larger value is airier (more space).
// Cuts are for a desktop viewport (>= 768px). On a narrow viewport (phone) the same layout holds less per screen and
// uses less space, so 'content' cuts scale by NARROW.content and 'space' cuts by NARROW.space; 'size' cuts (control
// heights, line height) stay, because touch targets and reading comfort do not shrink with the screen.
// Ink coverage is reported but not scored: on real pages photos, icons and logos saturate it (37-54% on very
// different sites in the 2026-11-30 check), so it does not separate a sparse page from a busy one.
export const NARROW = { maxWidth: 767, content: 0.4, space: 0.6 };
export const REPORTED = [['ink coverage', 'coverage.page', '%']];
export const METRICS = [
  ['text per screen', 'perScreen.chars', 'chars', 'up', [500, 1200, 2500], 'content'],
  ['actions per screen', 'perScreen.targets', 'targets', 'up', [8, 16, 30], 'content'],
  ['space between blocks (p75)', 'gaps.p75', 'px', 'down', [120, 64, 32], 'space'],
  ['band padding', 'bandPadding.median', 'px', 'down', [80, 48, 24], 'space'],
  ['card inset', 'cardInset.median', 'px', 'down', [32, 20, 12], 'space'],
  ['button height', 'controls.button', 'px', 'down', [52, 44, 36], 'size'],
  ['list/table row height', 'rows.median', 'px', 'down', [72, 56, 40], 'size'],
  ['body line height', 'text.lineHeightRatio', '×', 'down', [1.6, 1.45, 1.3], 'size'],
];
const get = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
const scoreOf = (v, dir, cuts) => {
  if (v == null || !Number.isFinite(v)) return null;
  if (dir === 'up') return v < cuts[0] ? 1 : v < cuts[1] ? 2 : v < cuts[2] ? 3 : 4;
  return v >= cuts[0] ? 1 : v >= cuts[1] ? 2 : v >= cuts[2] ? 3 : 4;
};
export const labelOf = (s) => (s == null ? null : s < 1.75 ? 'airy' : s < 2.4 ? 'comfortable' : s < 3.1 ? 'compact' : 'dense');
const usable = (d, path) => !((path === 'rows.median' && (d.rows?.count ?? 0) < 6) || (path === 'cardInset.median' && (d.cardInset?.count ?? 0) < 2) || (path === 'bandPadding.median' && (d.bandPadding?.count ?? 0) < 2));
export const cutsFor = (cuts, kind, width) => (width && width <= NARROW.maxWidth && NARROW[kind] ? cuts.map((c) => Math.round(c * NARROW[kind] * 100) / 100) : cuts);
// width: the viewport width the block was measured at (narrow viewports use scaled cuts, see NARROW)
export function profile(d, width) {
  const metrics = {};
  for (const [name, path, unit, dir, cuts, kind] of METRICS) {
    const v = usable(d, path) ? get(d, path) : null;
    const s = scoreOf(v, dir, cutsFor(cuts, kind, width));
    if (s != null) metrics[name] = { value: Math.round(v * 10) / 10, unit, score: s };
  }
  const ss = Object.values(metrics).map((m) => m.score);
  for (const [name, path, unit] of REPORTED) { const v = get(d, path); if (v != null && Number.isFinite(v)) metrics[name] = { value: Math.round(v * 10) / 10, unit, score: null }; }
  const score = ss.length ? Math.round((ss.reduce((a, b) => a + b, 0) / ss.length) * 100) / 100 : null;
  return { score, label: labelOf(score), metrics };
}
const median = (xs) => { const a = xs.filter((x) => x != null && Number.isFinite(x)).sort((p, q) => p - q); return a.length ? (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2) : null; };
// combine pages of one width: median of each raw value, then score
export function combine(blocks) {
  const out = {};
  for (const [, path] of METRICS) {
    const vals = blocks.filter((d) => usable(d, path)).map((d) => get(d, path));
    const v = median(vals);
    if (v == null) continue;
    const keys = path.split('.');
    let o = out; for (const k of keys.slice(0, -1)) o = o[k] ??= {};
    o[keys.at(-1)] = v;
    if (keys[0] === 'rows') out.rows.count = 99; if (keys[0] === 'cardInset') out.cardInset.count = 99; if (keys[0] === 'bandPadding') out.bandPadding.count = 99;
  }
  for (const k of ['coverage.page', 'coverage.firstFold', 'gaps.median', 'firstFold.chars', 'firstFold.targets', 'columns.mode', 'text.charsPerLine', 'text.bodySize', 'controls.field', 'perScreen.media']) {
    const v = median(blocks.map((d) => get(d, k)));
    if (v == null) continue;
    const keys = k.split('.'); (out[keys[0]] ??= {})[keys[1]] = v;
  }
  return out;
}
// one sentence with the numbers, for DESIGN.md / RULES.md
export function sentence(p, raw, width) {
  if (!p?.label) return null;
  const m = (n) => p.metrics[n];
  const bits = [];
  if (m('band padding')) bits.push(`sections padded ~${Math.round(m('band padding').value)}px`);
  if (m('space between blocks (p75)')) bits.push(`blocks ~${Math.round(m('space between blocks (p75)').value)}px apart`);
  if (m('card inset')) bits.push(`cards inset ~${Math.round(m('card inset').value)}px`);
  if (m('button height')) bits.push(`buttons ${Math.round(m('button height').value)}px`);
  if (m('list/table row height')) bits.push(`list rows ~${Math.round(m('list/table row height').value)}px`);
  if (m('text per screen')) bits.push(`~${Math.round(m('text per screen').value / 50) * 50} characters and ~${Math.round(m('actions per screen')?.value ?? 0)} actions per screen`);
  if (raw?.columns?.mode) bits.push(`grids of ${raw.columns.mode} columns`);
  return `**${p.label}** (measured at ${width}px, score ${p.score} on the 1-4 scale in analysis/RULES.md): ${bits.join(', ')}.`;
}
