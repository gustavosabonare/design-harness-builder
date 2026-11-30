#!/usr/bin/env node
// Step 7 (automatic): the analysis checklist. One line per thing a harness needs, each marked
//   found      ✅  measured on the site or read from an official source (with the evidence)
//   inferred   🟡  derived by a rule, chosen in a decision, assumed, or low confidence (with what to confirm)
//   missing    ❌  not found anywhere (with the next action)
//   n/a        ➖  does not apply to this brand (e.g. no shadows on the site)
// Reads  _extraction/{intake,sources,analysis,mapping,decisions}.json, _extraction/interpretation.md and, when they
//        exist, the design system's BRIEF.md, assets.json and tokens.json. Never another design system.
// Writes _extraction/REPORT.md (for people) and _extraction/report.json (for scripts and the agent).
// Usage: node analysis/scripts/report.mjs <ds>
// Run it after step 6 and again whenever something changes; it works at any point (what is not done yet is "missing").
import fs from 'node:fs';
import path from 'node:path';
import { args, dsId, exDir, needIntake, readJSON, writeJSON, writeFile, today, P, ROOT } from './lib/common.mjs';

const { pos } = args();
const ds = dsId(pos, 'report.mjs');
const intake = needIntake(ds);
const opt = (f) => (fs.existsSync(f) ? (f.endsWith('.json') ? readJSON(f) : fs.readFileSync(f, 'utf8')) : null);
const sources = opt(exDir(ds, 'sources.json'));
const A = opt(exDir(ds, 'analysis.json'));
const mapping = opt(exDir(ds, 'mapping.json'));
const decisions = opt(exDir(ds, 'decisions.json'))?.decisions || null;
const interp = opt(exDir(ds, 'interpretation.md'));
const brief = opt(P('design-systems', ds, 'BRIEF.md'));
const assets = opt(P('design-systems', ds, 'assets.json'));
const contract = readJSON(P('core', 'token-contract.json'));
const captures = fs.existsSync(exDir(ds, 'capture')) ? fs.readdirSync(exDir(ds, 'capture')).filter((f) => f.endsWith('.json')) : [];

const ICON = { found: '✅', inferred: '🟡', missing: '❌', 'n/a': '➖' };
const sections = [];
let cur;
const section = (title) => { cur = { title, items: [] }; sections.push(cur); };
const item = (id, label, status, evidence, next = '') => cur.items.push({ id, label, status, evidence, next, blocking: false });
const block = () => { cur.items[cur.items.length - 1].blocking = true; };
const tokens = Object.fromEntries((mapping?.tokens || []).map((t) => [t.token, t]));
const PH = /\{\{[A-Za-z_][A-Za-z0-9_|/ .-]*\}\}/;
const mdSection = (md, name) => md?.match(new RegExp(`^## ${name}\\s*\\n([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, 'm'))?.[1].trim() || '';
const tableRows = (txt) => txt.split('\n').filter((l) => /^\|/.test(l) && !/^\|\s*-/.test(l)).slice(1).filter((l) => !/<|\.\.\./.test(l));

// ---------- 1. Sources ----------
section('Sources');
{
  const pages = intake.pages.length;
  const widths = intake.viewports.length;
  item('S1', 'Rendered pages captured (live site, or the repository running locally)', pages && captures.length >= pages * widths ? 'found' : captures.length ? 'inferred' : 'missing',
    captures.length ? `${captures.length} capture(s) of ${pages} page(s) × ${widths} viewport(s) (${intake.source || 'local pages'})` : pages ? 'no capture yet' : 'no page in intake.json',
    pages && captures.length >= pages * widths ? '' : pages ? `node analysis/scripts/capture.mjs ${ds}` : 'render the repository (repo.md, "To see it rendered"), add the localhost URLs to intake.json pages, then capture');
  if (!captures.length) block();
  if (!sources) {
    item('S2', 'References searched (design system site, Storybook, packages, brand guide, Figma)', 'missing', 'sources.json does not exist', `node analysis/scripts/discover.mjs ${ds}, then the web searches (step 2)`);
  } else {
    const refs = sources.references || [];
    const used = refs.filter((r) => r.status === 'used');
    const byTrust = (t) => used.filter((r) => r.trust === t || r.trust === `${t}?`);
    const todoS = (sources.web_searches || []).filter((s) => s.status === 'todo');
    const todoR = refs.filter((r) => r.status === 'todo');
    item('S2', 'Web searches run', todoS.length ? 'missing' : 'found', `${(sources.web_searches || []).length - todoS.length} of ${(sources.web_searches || []).length} done`, todoS.length ? `run: ${todoS.map((s) => `\`${s.query}\``).join(', ')}` : '');
    item('S3', 'References reviewed', todoR.length ? 'inferred' : 'found', `${refs.length} found, ${refs.length - todoR.length} reviewed, ${used.length} used`, todoR.length ? `open and set status on ${todoR.length}: ${todoR.slice(0, 4).map((r) => r.url).join(', ')}${todoR.length > 4 ? ' ...' : ''}` : '');
    item('S4', 'Code the brand ships (token package, Storybook, own CSS tokens)', byTrust('A').length || fs.existsSync(exDir(ds, 'repo-findings.md')) ? 'found' : (sources.site?.cssVars?.prefixes || []).some((p) => p.looksLikeTokens) ? 'inferred' : 'missing',
      byTrust('A').length || fs.existsSync(exDir(ds, 'repo-findings.md')) ? [...byTrust('A').map((r) => r.title || r.url), fs.existsSync(exDir(ds, 'repo-findings.md')) && 'the repository (repo-findings.md)'].filter(Boolean).join('; ') : sources.site?.cssVars?.prefixes?.length ? `no package or Storybook; the site's CSS has ${sources.site.cssVars.total} variables (${sources.site.cssVars.prefixes.slice(0, 3).map((p) => p.prefix).join(', ')}): the capture reads them` : 'none found',
      byTrust('A').length || fs.existsSync(exDir(ds, 'repo-findings.md')) ? '' : 'nothing to do if the searches came back empty: the measured site is the source');
    item('S5', 'Official documents (design system site, brand guide, press kit, Figma)', byTrust('B').length ? 'found' : 'missing', byTrust('B').length ? byTrust('B').map((r) => `${r.kind}: ${r.title || r.url}`).join('; ') : 'none used', byTrust('B').length ? '' : 'ask the brand owner; until then usage rules and voice are assumptions');
    const fw = sources.site?.frameworks || [];
    item('S6', 'UI framework or platform', fw.length || sources.site?.platforms?.length ? 'found' : 'n/a', [...fw.map((f) => f.label), ...(sources.site?.platforms || []).map((p) => p.label)].join('; ') || 'none recognized (hand-written CSS)');
  }
  if (intake.repo) {
    const R = opt(exDir(ds, 'repo.json'));
    const findings = opt(exDir(ds, 'repo-findings.md'));
    if (!R) item('S8', 'Repository scanned', 'missing', intake.repo, `node analysis/scripts/scan-repo.mjs ${ds}`);
    else {
      const todo = R.budget.filter((b) => b.status === 'todo');
      const emptyCats = Object.entries(R.candidates).filter(([, v]) => !v.length).map(([k]) => k);
      item('S8', 'Repository scanned', R.limitHit ? 'inferred' : 'found', `${R.kind}; ${R.stack.join(', ') || 'stack not recognized'}; ${R.counts.files} files${emptyCats.length ? `; nothing found for ${emptyCats.join(', ')}` : ''}${R.limitHit ? `; limit hit (${R.limitHit})` : ''}`, R.limitHit ? 'scan a sub-folder (the package that holds the design system)' : '');
      item('S9', 'Reading budget read', todo.length ? 'missing' : 'found', `${R.budget.length - todo.length} of ${R.budget.length} file(s) read${R.budget.some((b) => b.added) ? `, ${R.budget.filter((b) => b.added).length} added (one hop)` : ''}`, todo.length ? `read: ${todo.slice(0, 4).map((b) => b.file).join(', ')}${todo.length > 4 ? ' ...' : ''}` : '');
      const fSecs = ['Tokens', 'Components', 'Shell', 'Assets', 'Rules', 'Not found'];
      const fEmpty = findings ? fSecs.filter((x) => !mdSection(findings, x)) : fSecs;
      item('S10', 'Repository findings written (repo-findings.md)', !findings ? 'missing' : fEmpty.length ? 'inferred' : 'found', findings ? (fEmpty.length ? `empty sections: ${fEmpty.join(', ')}` : 'all sections') : 'not written', findings ? '' : 'step 2b: analysis/steps/02b-repository.md');
    }
  }
  item('S7', 'Brand brief (BRIEF.md)', brief ? (PH.test(brief) ? 'inferred' : 'found') : 'missing', brief ? `design-systems/${ds}/BRIEF.md${PH.test(brief) ? ', some fields still {{...}}' : ''}` : 'no brief',
    brief ? (PH.test(brief) ? 'fill what the site cannot show (sections 6, 9, 10, 11); the site wins where both say something' : '') : 'copy blueprints/design-system/BRIEF.template.md and ask the brand owner for the rules a page cannot show');
}

// ---------- 2. Tokens ----------
section('Tokens');
const GROUPS = [
  ['T1', 'Core colors (background, text, card, primary, secondary, muted, accent, border, input, ring)', (k) => /^color\./.test(k) && !/^color\.(success|warning|info|sale|highlight|overlay|destructive)$/.test(k)],
  ['T2', 'Status colors (destructive, success, warning, info)', (k) => /^color\.(destructive|success|warning|info)$/.test(k)],
  ['T3', 'Font families', (k) => /^font\./.test(k)],
  ['T4', 'Type scale (sizes, weights, line heights, tracking)', (k) => /^type\./.test(k)],
  ['T5', 'Corner radius', (k) => /^radius\./.test(k)],
  ['T6', 'Spacing unit', (k) => /^space\./.test(k)],
  ['T7', 'Shadows', (k) => /^shadow\./.test(k)],
  ['T8', 'Layout (max width, gutter)', (k) => /^layout\./.test(k)],
  ['T9', 'Motion (durations, easing)', (k) => /^motion\./.test(k)],
  ['T10', 'Brand-only colors (brand.color.*)', (k) => /^brand\./.test(k)],
];
if (!mapping) {
  item('T0', 'Token draft', 'missing', 'mapping.json does not exist', `node analysis/scripts/analyze.mjs ${ds} && node analysis/scripts/map.mjs ${ds}`); block();
} else {
  const universe = [...new Set([...contract.required, ...contract.optional, ...Object.keys(tokens)])];
  for (const [id, label, test] of GROUPS) {
    const keys = universe.filter(test);
    const req = keys.filter((k) => contract.required.includes(k));
    const have = keys.filter((k) => tokens[k]);
    const missingReq = req.filter((k) => !tokens[k]);
    const placeholder = have.filter((k) => PH.test(JSON.stringify(tokens[k].value)));
    const weak = have.filter((k) => /^(assumption|decision)/.test(tokens[k].origin) || tokens[k].confidence === 'low');
    const origins = {};
    for (const k of have) origins[tokens[k].origin] = (origins[tokens[k].origin] || 0) + 1;
    const ev = have.length ? `${have.length} token(s): ${Object.entries(origins).map(([o, n]) => `${n} ${o}`).join(', ')}` : 'none';
    if (!have.length && !req.length) { item(id, label, 'n/a', id === 'T10' ? 'no brand-only color added' : 'not seen on the site'); continue; }
    if (missingReq.length || placeholder.length) {
      item(id, label, 'missing', `${ev}; ${missingReq.length ? `missing: ${missingReq.join(', ')}` : ''}${placeholder.length ? ` waiting for a decision: ${placeholder.join(', ')}` : ''}`, 'answer the decisions (step 6), then re-run map.mjs'); block(); continue;
    }
    item(id, label, weak.length ? 'inferred' : 'found', ev + (weak.length ? `; to confirm: ${weak.slice(0, 6).map((k) => `${k} (${tokens[k].origin}, ${tokens[k].confidence})`).join(', ')}${weak.length > 6 ? ' ...' : ''}` : ''),
      weak.length ? 'confirm against an official source or a screenshot; record the answer in ASSUMPTIONS.md' : '');
  }
  const low = (mapping.contrast || []).filter((c) => c.ratio < 4.5);
  {
    // T12: color modes seen in the site's CSS, the repository, or a dark capture, against modes/ in the design system
    const seen = [];
    const sm = sources?.site?.modes;
    if (sm && (sm.modes.length || sm.media.length)) seen.push(`site CSS: ${[...sm.modes.map((m) => m.name), ...sm.media.map((m) => 'system ' + m.scheme)].join(', ')}`);
    const R = opt(exDir(ds, 'repo.json'));
    if (R?.modes && (R.modes.modes?.length || R.modes.media?.length || R.modes.files?.length)) seen.push(`repository: ${[...(R.modes.modes || []).map((m) => m.name), ...(R.modes.media || []).map((m) => 'system ' + m.scheme), ...(R.modes.files || []).slice(0, 2)].join(', ')}`);
    for (const sc of ['dark', 'light']) if (fs.existsSync(exDir(ds, `capture-${sc}`))) seen.push(`${sc} capture (capture-${sc}/)`);
    const modesDir = P('design-systems', ds, 'modes');
    const files = fs.existsSync(modesDir) ? fs.readdirSync(modesDir).filter((f) => f.endsWith('.json')) : [];
    if (files.length) item('T12', 'Color modes (light, dark...)', 'found', `modes/: ${files.join(', ')}${seen.length ? `; seen in ${seen.join('; ')}` : ''}`);
    else if (seen.length) item('T12', 'Color modes (light, dark...)', 'missing', `seen in ${seen.join('; ')}, but the design system has no modes/ file`, 'write modes/<mode>.json with the colors that change (step 10); one harness ships every mode');
    else item('T12', 'Color modes (light, dark...)', 'n/a', 'one mode: no mode selector or color-scheme block in the CSS, no mode files in the repository');
  }
  item('T11', 'Text contrast (4.5:1)', low.length ? 'inferred' : 'found', low.length ? `${low.length} pair(s) below 4.5:1 before adjustment: ${low.map((c) => `${c.fg} on ${c.bg} ${c.ratio}:1`).join('; ')}` : `${(mapping.contrast || []).length} pair(s) checked`, low.length ? 'the contrast decisions fix them; keep the brand color where it is only used for large text' : '');
}

// ---------- 3. Interpretation ----------
section('Interpretation');
if (!A) {
  item('I0', 'Measured facts (analysis.md)', 'missing', 'analysis.json does not exist', `node analysis/scripts/analyze.mjs ${ds}`); block();
} else {
  item('I1', 'Theme', 'found', `${A.theme.mode}, page background ${A.theme.pageBg}${A.theme.otherToneShare ? `, ${Math.round(A.theme.otherToneShare * 100)}% of bands in the other tone` : ''}`);
  const d = A.density?.wide;
  item('I2', 'Density', d?.label ? (A.density.divergent ? 'inferred' : 'found') : 'missing', d?.label ? `${d.label} (score ${d.score} at ${d.width}px)${A.density.divergent ? '; pages differ by 2+ steps' : ''}` : 'not measured (old captures)', d?.label ? (A.density.divergent ? 'say in DESIGN.md which density each page type uses, or split portals' : '') : 're-capture with the current capture.js');
  const fs_ = A.fonts || {};
  const lic = (s) => (/^open|system/.test(s || '') ? 'open' : /licensed/.test(s || '') ? 'licensed' : 'unknown');
  item('I3', 'Fonts and licenses', [fs_.bodyStatus, fs_.displayStatus].every((s) => lic(s) === 'open') ? 'found' : 'inferred', `display ${fs_.display} (${fs_.displayStatus}); body ${fs_.body} (${fs_.bodyStatus})`, [fs_.bodyStatus, fs_.displayStatus].every((s) => lic(s) === 'open') ? '' : 'a licensed or unknown font gets an open substitute (font decision) until the owner sends files');
  const b = A.buttons || {};
  item('I4', 'Buttons (primary, secondary)', b.primary && b.secondary ? 'found' : b.primary ? 'inferred' : 'missing', [b.primary && `primary ${b.primary.bg} ×${b.primary.count}`, b.secondary && `secondary ${b.secondary.bg || b.secondary.border} ×${b.secondary.count}`, b.otherTonePrimary && 'other-tone primary'].filter(Boolean).join('; ') || 'no button captured', b.primary ? (b.secondary ? '' : 'secondary is derived; check a page with two actions') : 'capture a page with a call to action');
  item('I5', 'Cards', A.card ? 'found' : 'n/a', A.card ? `${A.card.bg}, radius ${A.card.radius}px, ×${A.card.count}` : 'no repeated surface (flat layout)');
  item('I6', 'Form fields', A.field ? 'found' : 'missing', A.field ? `${A.field.style || ''} border ${A.field.border || '-'}, radius ${A.field.radius}px, height ${A.field.height}px` : 'no field captured', A.field ? '' : 'add a page with a form (contact, search, sign-up) to the intake and re-capture');
  const h = A.shell?.header, f = A.shell?.footer;
  const navItems = (A.shell?.navs || []).flatMap((n) => n.items || []);
  item('I7', 'Shell: header and navigation', h ? 'found' : 'missing', h ? `header${navItems.length ? `, ${navItems.length} navigation item(s)` : ''}` : 'no header landmark', h ? '' : 'describe the header in SKELETON.md from the screenshots');
  item('I8', 'Shell: footer', f ? 'found' : 'missing', f ? 'footer measured' : 'no footer landmark', f ? '' : 'describe the footer from the screenshots');
  item('I9', 'Page bands (template rows)', A.bands?.length ? 'found' : 'missing', `${A.bands?.length || 0} band(s) on ${A.pages.length} page(s)`);
}
if (!decisions) {
  item('I10', 'Decisions answered', 'missing', 'decisions.json does not exist', `node analysis/scripts/map.mjs ${ds}`);
} else {
  const blocking = decisions.filter((d) => d.choice === null && d.default === null);
  const byDefault = decisions.filter((d) => d.choice === null && d.default !== null);
  item('I10', 'Decisions answered', blocking.length ? 'missing' : byDefault.length ? 'inferred' : 'found', `${decisions.length} decision(s): ${decisions.length - blocking.length - byDefault.length} answered, ${byDefault.length} on default, ${blocking.length} blocking`, blocking.length ? `answer ${blocking.map((d) => d.id).join(', ')} (step 6)` : byDefault.length ? `confirm the defaults: ${byDefault.map((d) => d.id).join(', ')}` : '');
  if (blocking.length) block();
}
if (!interp) {
  item('I11', 'Interpretation (identity, color ratio, components, shell, templates)', 'missing', 'interpretation.md does not exist', 'step 6: analysis/steps/06-interpret.md');
} else {
  const want = ['Identity', 'Color ratio', 'Components', 'Shell', 'Templates', 'Gaps'];
  const empty = want.filter((s) => !mdSection(interp, s) || /^<.*>$/.test(mdSection(interp, s)));
  const comps = tableRows(mdSection(interp, 'Components'));
  const tmpls = tableRows(mdSection(interp, 'Templates'));
  item('I11', 'Interpretation written', empty.length ? 'inferred' : 'found', empty.length ? `empty sections: ${empty.join(', ')}` : 'all six sections', empty.length ? 'complete interpretation.md' : '');
  item('I12', 'Component list', comps.length ? 'found' : 'missing', comps.length ? comps.map((r) => r.split('|')[1].trim()).join(', ') : 'no component in interpretation.md');
  item('I13', 'Page templates', tmpls.length ? 'found' : 'missing', tmpls.length ? tmpls.map((r) => r.split('|')[1].trim()).join(', ') : 'no template in interpretation.md');
  const gaps = mdSection(interp, 'Gaps');
  item('I14', 'Known gaps', /^(none|-|)$/i.test(gaps) ? 'n/a' : 'inferred', /^(none|-|)$/i.test(gaps) ? 'none listed' : gaps.split('\n').filter(Boolean).slice(0, 4).join(' / '), /^(none|-|)$/i.test(gaps) ? '' : 're-capture or ask the brand owner; never fill a gap with a guess');
}

// ---------- 4. What a page cannot show ----------
section('Brand rules a page cannot show');
{
  const used = (sources?.references || []).filter((r) => r.status === 'used');
  const usedFor = (u) => used.filter((r) => (r.use || []).includes(u));
  const briefHas = (n) => brief && (() => { const s = brief.match(new RegExp(`^## ${n}\\.[^\\n]*\\n([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, 'm'))?.[1] || ''; return s.trim() && !PH.test(s); })();
  const rule = (id, label, briefN, useKey, next) => {
    const refs = usedFor(useKey);
    item(id, label, refs.length || briefHas(briefN) ? 'found' : 'missing', [refs.length && `from ${refs.map((r) => r.title || r.url).join('; ')}`, briefHas(briefN) && `BRIEF.md section ${briefN}`].filter(Boolean).join('; ') || 'no source', refs.length || briefHas(briefN) ? '' : next);
  };
  const logoFiles = Object.values(assets?.logo || {}).filter((l) => l?.file && fs.existsSync(P('design-systems', ds, l.file)));
  const logo = assets?.status === 'real' && logoFiles.length > 0;
  item('R1', 'Logo files', logo ? 'found' : logoFiles.length ? 'inferred' : 'missing', logo ? `assets.json: ${logoFiles.length} logo file(s), status real` : logoFiles.length ? `${logoFiles.length} logo file(s), status not "real"` : 'no logo file (the harness writes the brand name as text)', logo ? '' : 'ask the brand owner for the SVG files (never copied from the site)');
  rule('R2', 'Tone of voice', 9, 'voice', 'ask the brand owner, or read it from the official brand guide; PRODUCT.md keeps {{...}} until then');
  rule('R3', 'Imagery and iconography', 6, 'rules', 'describe it from the screenshots and mark it as an assumption');
  rule('R4', 'Color usage rules (ratio, where each color may appear)', 2, 'rules', 'take the color ratio from interpretation.md and mark it as observed');
  rule('R5', 'Legal and accessibility constraints', 11, 'rules', 'default to WCAG 2.2 AA and no legal text; confirm with the owner');
}

// ---------- write ----------
const all = sections.flatMap((s) => s.items);
const count = (st) => all.filter((i) => i.status === st).length;
const blockers = all.filter((i) => i.blocking);
const report = { format: 'design-analysis-report/1', design_system: ds, generated: today(), counts: { found: count('found'), inferred: count('inferred'), missing: count('missing'), 'n/a': count('n/a') }, blocking: blockers.map((i) => i.id), sections };
writeJSON(exDir(ds, 'report.json'), report);

const esc = (s) => String(s ?? '').replace(/\|/g, '/').replace(/\n/g, ' ');
const L = [`# Analysis report: ${intake.name}`, '', `Generated by \`node analysis/scripts/report.mjs ${ds}\` on ${today()} from \`_extraction/\`. Re-run it after every step; do not edit by hand.`, ''];
L.push(`**${ICON.found} ${count('found')} found · ${ICON.inferred} ${count('inferred')} inferred · ${ICON.missing} ${count('missing')} missing · ${ICON['n/a']} ${count('n/a')} n/a**`, '');
L.push(blockers.length ? `**Blocks the next step:** ${blockers.map((i) => `${i.id} ${i.label}`).join('; ')}.` : '**Nothing blocks the scaffold.** Missing items become `{{...}}` fields or rows in ASSUMPTIONS.md.', '');
L.push(`Legend: ${ICON.found} found (measured or official source) · ${ICON.inferred} inferred (rule, decision, default or low confidence: confirm) · ${ICON.missing} missing (next action) · ${ICON['n/a']} does not apply.`, '');
for (const s of sections) {
  L.push(`## ${s.title}`, '', '| | # | Item | Evidence | Next action |', '|---|---|---|---|---|');
  for (const i of s.items) L.push(`| ${ICON[i.status]} | ${i.id} | ${esc(i.label)}${i.blocking ? ' **(blocking)**' : ''} | ${esc(i.evidence)} | ${esc(i.next) || '-'} |`);
  L.push('');
}
writeFile(exDir(ds, 'REPORT.md'), L.join('\n'));
console.log(`wrote ${path.relative(ROOT, exDir(ds, 'REPORT.md'))}: ${count('found')} found, ${count('inferred')} inferred, ${count('missing')} missing, ${count('n/a')} n/a; ${blockers.length} blocking.`);
console.log(blockers.length ? `Next: ${blockers[0].next || blockers[0].label}` : `Next: node analysis/scripts/scaffold.mjs ${ds} --stacks=react-shadcn-tailwind,html-tailwind`);
