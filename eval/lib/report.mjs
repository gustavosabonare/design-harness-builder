import fs from 'node:fs';
import path from 'node:path';
import { listRuns, loadScenario, loadSuite, outDir, readJson } from './common.mjs';
import { RULES } from './checks.mjs';

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const fmt = (n, d = 0) => (n == null || Number.isNaN(n) ? '—' : n.toFixed(d));
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function pairs(xs, fn) {
  const out = [];
  for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) out.push(fn(xs[i], xs[j]));
  return out;
}
const visualSimilarity = (a, b) => 100 - (mean(a.map((v, i) => Math.abs(v - b[i]))) / 255) * 100;
const jaccard = (a, b) => {
  const A = new Set(a), B = new Set(b);
  const inter = [...A].filter((x) => B.has(x)).length;
  const union = new Set([...A, ...B]).size;
  return union ? (inter / union) * 100 : 100;
};

function group(results) {
  const groups = new Map();
  for (const r of results) {
    const k = `${r.scenario}|${r.variant}|${r.label}`;
    if (!groups.has(k)) groups.set(k, { scenario: r.scenario, variant: r.variant, label: r.label, runs: [] });
    groups.get(k).runs.push(r);
  }
  for (const g of groups.values()) {
    const e = g.runs.filter((r) => !r.no_output); // runs where the agent produced a page
    g.no_output = g.runs.length - e.length;
    const fps = e.map((r) => r.browser?.fingerprint).filter(Boolean);
    g.n = e.length;
    g.build = e.length ? (e.filter((r) => r.build.ok).length / e.length) * 100 : null;
    g.score = mean(e.map((r) => r.score.total));
    g.judge = mean(e.map((r) => r.judge?.total).filter((x) => x != null));
    g.colors = mean(e.map((r) => r.code.counts.off_token_colors));
    g.arbitrary = mean(e.map((r) => r.code.counts.arbitrary_values));
    g.raw = mean(e.map((r) => r.code.counts.raw_elements));
    g.a11y = mean(e.map((r) => r.browser?.axe?.serious).filter((x) => x != null));
    g.harness_use = mean(e.map((r) => r.code.info.harness_utilities));
    g.visual_consistency = fps.length > 1 ? mean(pairs(fps, visualSimilarity)) : null;
    g.class_consistency = e.length > 1 ? mean(pairs(e.map((r) => r.code.classes), jaccard)) : null;
    g.duration = mean(e.map((r) => r.duration_s).filter((x) => x != null));
    g.cost = mean(e.map((r) => r.cost_usd).filter((x) => x != null));
  }
  return [...groups.values()].sort((a, b) => a.scenario.localeCompare(b.scenario) || a.label.localeCompare(b.label) || a.variant.localeCompare(b.variant));
}

const COLS = [
  ['n', 'Runs', 0], ['no_output', 'No output', 0], ['score', 'Auto score', 0], ['judge', 'Judge score', 0], ['build', 'Build ok %', 0],
  ['colors', 'Off-token colors', 1], ['arbitrary', 'Arbitrary', 1], ['raw', 'Recreated comps', 1], ['a11y', 'Serious a11y', 1],
  ['harness_use', 'Harness use', 1], ['visual_consistency', 'Visual consist. %', 0], ['class_consistency', 'Class consist. %', 0],
  ['duration', 'Duration s', 0], ['cost', 'Cost US$', 2],
];

function summaryTable(groups) {
  return `<div class="scroll"><table><thead><tr><th>Scenario</th><th>Tool</th><th>Variant</th>${COLS.map(([, t]) => `<th>${t}</th>`).join('')}</tr></thead><tbody>
${groups.map((g) => `<tr><td>${esc(g.scenario)}</td><td>${esc(g.label)}</td><td><span class="var ${g.variant}">${g.variant}</span></td>${COLS.map(([k, , d]) => `<td class="num">${fmt(g[k], d)}</td>`).join('')}</tr>`).join('\n')}
</tbody></table></div>`;
}

function deltas(groups) {
  const rows = [];
  for (const w of groups.filter((g) => g.variant === 'with')) {
    const wo = groups.find((g) => g.variant === 'without' && g.scenario === w.scenario && g.label === w.label);
    if (!wo) continue;
    const d = (k) => (w[k] != null && wo[k] != null ? w[k] - wo[k] : null);
    const sign = (v, higherIsBetter = true) => (v == null ? '—' : `<span class="${(v > 0) === higherIsBetter ? 'good' : v === 0 ? '' : 'bad'}">${v > 0 ? '+' : ''}${fmt(v, 1)}</span>`);
    rows.push(`<tr><td>${esc(w.scenario)}</td><td>${esc(w.label)}</td><td class="num">${sign(d('score'))}</td><td class="num">${sign(d('judge'))}</td><td class="num">${sign(d('colors'), false)}</td><td class="num">${sign(d('raw'), false)}</td><td class="num">${sign(d('visual_consistency'))}</td></tr>`);
  }
  if (!rows.length) return '';
  return `<h2>Harness effect (with − without)</h2><div class="scroll"><table><thead><tr><th>Scenario</th><th>Tool</th><th>Auto score</th><th>Judge score</th><th>Off-token colors</th><th>Recreated comps</th><th>Visual consist.</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}

function card(r) {
  if (r.no_output) {
    return `<figure class="card"><div class="noimg failed">agent produced no page</div><figcaption><strong>r${r.repeat}</strong> · not scored · <a href="${r.id}/eval/agent.log" target="_blank">agent.log</a></figcaption></figure>`;
  }
  const base = `${r.id}/eval/shots`;
  const has = fs.existsSync(path.join(r._dir, 'eval', 'shots', 'fold-1440.png'));
  const viol = RULES.map((x) => [x, r.code.violations[x.id]]).filter(([, v]) => v.length);
  return `<figure class="card">
  ${has ? `<a href="${base}/1440.png" target="_blank"><img loading="lazy" src="${base}/fold-1440.png" alt="${esc(r.id)} at 1440px"></a>` : `<div class="noimg">${r.build.ok ? 'no screenshot' : 'build failed'}</div>`}
  <figcaption>
    <strong>r${r.repeat}</strong> · score <b>${r.score.total}</b>${r.judge?.total != null ? ` · judge <b>${r.judge.total}</b>` : ''}
    ${has ? `· <a href="${base}/360.png" target="_blank">360</a> <a href="${base}/768.png" target="_blank">768</a> <a href="${base}/1440.png" target="_blank">1440</a>` : ''}
    <details><summary>details</summary>
      ${r.judge?.comment ? `<p class="judge">${esc(r.judge.comment)}</p>` : ''}
      <ul>${Object.entries(r.score.items).map(([k, v]) => `<li>${k}: ${v}</li>`).join('')}</ul>
      ${viol.length ? `<p><b>Violations</b></p><ul>${viol.map(([x, v]) => `<li>${esc(x.name)}: ${v.length} <small>${v.slice(0, 4).map((o) => `${esc(o.file)}:${o.line} <code>${esc(o.match)}</code>`).join(', ')}</small></li>`).join('')}</ul>` : '<p>No code violations.</p>'}
      ${r.browser?.axe?.violations?.length ? `<p><b>Accessibility</b></p><ul>${r.browser.axe.violations.map((v) => `<li>${esc(v.impact)}: ${esc(v.help)} (${v.nodes})</li>`).join('')}</ul>` : ''}
      <p><a href="${r.id}/project/src/App.tsx" target="_blank">App.tsx</a> · <a href="${r.id}/eval/prompt.md" target="_blank">prompt</a></p>
    </details>
  </figcaption>
</figure>`;
}

function gallery(scenarioId, groups) {
  const sc = loadScenario(scenarioId);
  const gs = groups.filter((g) => g.scenario === scenarioId);
  return `<section><h2>${esc(scenarioId)}</h2><p class="ask">${esc(sc.prompt)}</p>
<div class="columns">${gs.map((g) => `<div class="column"><h3>${esc(g.label)} <span class="var ${g.variant}">${g.variant}</span></h3><p class="summary">score ${fmt(g.score)}${g.judge != null ? ` · judge ${fmt(g.judge)}` : ''}${g.visual_consistency != null ? ` · consist. ${fmt(g.visual_consistency)}%` : ''}</p>${g.runs.sort((a, b) => a.repeat - b.repeat).map(card).join('')}</div>`).join('')}</div></section>`;
}

export function report(suiteName, opts) {
  const suite = loadSuite(suiteName);
  const suiteDir = path.join(outDir(opts), suite.name);
  const results = listRuns(suiteDir)
    .filter((r) => fs.existsSync(path.join(r.dir, 'eval', 'result.json')))
    .map((r) => ({ ...readJson(path.join(r.dir, 'eval', 'result.json')), _dir: r.dir }));
  if (!results.length) return console.log('No results yet. Run "evaluate" first.');
  const groups = group(results);
  const scenarios = [...new Set(groups.map((g) => g.scenario))];

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Eval ${esc(suite.name)}</title>
<style>
:root{--bg:#fafafa;--fg:#1a1a1a;--mut:#666;--card:#fff;--bd:#ddd;--with:#0b6b3a;--without:#8a5a00;--good:#0b6b3a;--bad:#b00020}
@media (prefers-color-scheme:dark){:root{--bg:#121212;--fg:#eee;--mut:#aaa;--card:#1d1d1d;--bd:#333;--with:#5fd18f;--without:#f0b44c;--good:#5fd18f;--bad:#ff7b8a}}
*{box-sizing:border-box}body{margin:0;padding:24px 16px;background:var(--bg);color:var(--fg);font:14px/1.5 system-ui,sans-serif}
main{max-width:1600px;margin:0 auto}h1{font-size:22px;margin:0 0 4px}h2{font-size:18px;margin:32px 0 8px}h3{font-size:14px;margin:0 0 4px}
.mut,.ask,.summary{color:var(--mut)}.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;background:var(--card)}
th,td{border:1px solid var(--bd);padding:6px 8px;text-align:left;white-space:nowrap}td.num{text-align:right;font-variant-numeric:tabular-nums}
.var{font-size:12px;font-weight:600;padding:1px 6px;border-radius:4px;border:1px solid currentColor}.var.with{color:var(--with)}.var.without{color:var(--without)}
.good{color:var(--good);font-weight:600}.bad{color:var(--bad);font-weight:600}
.columns{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px}.column{min-width:0}
.card{margin:0 0 12px;background:var(--card);border:1px solid var(--bd);border-radius:6px;overflow:hidden}
.card img{display:block;width:100%;aspect-ratio:1440/900;object-fit:cover;object-position:top;background:var(--bd)}
.noimg{aspect-ratio:1440/900;display:grid;place-items:center;color:var(--mut);background:var(--bd)}.noimg.failed{color:var(--bad)}
figcaption{padding:8px 10px}details{margin-top:4px}ul{margin:4px 0;padding-left:18px}code{font-size:12px}.judge{font-style:italic}
a{color:inherit}
</style></head><body><main>
<h1>Eval: ${esc(suite.name)}</h1>
<p class="mut">${esc(suite.description ?? '')} · ${results.length} runs evaluated · generated ${new Date().toLocaleString('en-US')}</p>
<p class="mut">Runs where the agent produced no page (failed to start, crashed) are counted under "No output" and left out of every average.</p>
<p class="mut">Auto score (0-100): build, types, colors and values outside the tokens, recreated components, generic copy, emoji, forbidden libs, accessibility (axe) and console errors. Consistency: average similarity between repeats (visual first fold at 1440px and set of classes used).</p>
<h2>Summary</h2>${summaryTable(groups)}
${deltas(groups)}
${scenarios.map((s) => gallery(s, groups)).join('\n')}
</main></body></html>`;

  fs.writeFileSync(path.join(suiteDir, 'report.html'), html);
  const csv = [['scenario', 'label', 'variant', ...COLS.map(([k]) => k)].join(',')]
    .concat(groups.map((g) => [g.scenario, g.label, g.variant, ...COLS.map(([k, , d]) => fmt(g[k], d))].join(',')))
    .join('\n');
  fs.writeFileSync(path.join(suiteDir, 'summary.csv'), csv + '\n');
  console.log(`Report: ${path.join(suiteDir, 'report.html')}`);
}
