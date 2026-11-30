import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  EVAL_DIR, ROOT, agentLabel, copyDir, exec, loadScenario, loadSuite, outDir, runId, writeJson,
} from './common.mjs';
import { addComponents } from './shadcn.mjs';

export const fileHash = (f) => (fs.existsSync(f) ? crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex') : null);

/** Base project installed once: <out>/_base (npm install + shadcn components). */
export async function setupBase(opts) {
  const base = path.join(outDir(opts), '_base');
  const ready = path.join(base, '.ready');
  if (fs.existsSync(ready) && !opts.redo) {
    console.log(`Base already set up in ${base}`);
    return base;
  }
  console.log(`Setting up base project in ${base} ...`);
  copyDir(path.join(EVAL_DIR, 'base-project'), base, ['node_modules']);
  const log = path.join(base, '.setup.log');
  let r = await exec('npm', ['install', '--no-audit', '--no-fund'], { cwd: base, log });
  if (r.code !== 0) throw new Error(`npm install failed; see ${log}`);
  if (!opts['no-shadcn']) {
    const comps = fs.readFileSync(path.join(base, 'components.txt'), 'utf8').split(/\s+/).filter(Boolean);
    console.log(`Downloading ${comps.length} shadcn/ui components from the registry ...`);
    const { deps, devDeps } = await addComponents(base, comps, { log: (t) => fs.appendFileSync(log, t) });
    if (deps.length) {
      r = await exec('npm', ['install', '--no-audit', '--no-fund', ...deps], { cwd: base, log });
      if (r.code !== 0) throw new Error(`npm install of component dependencies failed; see ${log}`);
    }
    if (devDeps.length) {
      r = await exec('npm', ['install', '-D', '--no-audit', '--no-fund', ...devDeps], { cwd: base, log });
      if (r.code !== 0) throw new Error(`npm install of component dev dependencies failed; see ${log}`);
    }
  }
  fs.writeFileSync(ready, new Date().toISOString());
  return base;
}

function linkNodeModules(base, project) {
  const target = path.join(base, 'node_modules');
  const link = path.join(project, 'node_modules');
  if (!fs.existsSync(link)) fs.symlinkSync(target, link, process.platform === 'win32' ? 'junction' : 'dir');
}

const built = new Set();
async function buildHarness(id) {
  if (built.has(id)) return;
  const r = await exec(process.execPath, [path.join(ROOT, 'scripts', 'build.mjs'), id], { cwd: ROOT });
  if (r.code !== 0) throw new Error(`build.mjs ${id} failed:\n${r.output}`);
  built.add(id);
}

/** Wires the harness into the project the way the installer would: copies dist/<harness> and imports the tokens in the CSS. */
function installHarness(id, project) {
  copyDir(path.join(ROOT, 'dist', id), project);
  const css = path.join(project, 'src', 'index.css');
  const fonts = fs.existsSync(path.join(project, 'design', 'fonts.css')) ? '@import "../design/fonts.css";\n' : '';
  fs.writeFileSync(css, `@import "tailwindcss";\n@import "tw-animate-css";\n@import "../design/tokens.css";\n${fonts}`);
}

export function buildPrompt(scenario, variant) {
  const common = fs.readFileSync(path.join(EVAL_DIR, 'common-instructions.md'), 'utf8');
  const parts = [scenario.prompt];
  if (variant === 'without' && scenario.extra_without_harness) parts.push(scenario.extra_without_harness);
  return `${parts.join(' ')}\n\n${common}`;
}

export async function prepare(suiteName, opts) {
  const suite = loadSuite(suiteName);
  const base = await setupBase(opts);
  const suiteDir = path.join(outDir(opts), suite.name);
  writeJson(path.join(suiteDir, 'suite.json'), suite);
  let created = 0;
  for (const scenarioId of suite.scenarios) {
    const scenario = loadScenario(scenarioId);
    for (const variant of suite.variants) {
      if (variant === 'with') await buildHarness(scenario.harness);
      for (const agent of suite.agents) {
        for (let n = 1; n <= (suite.repeats ?? 1); n++) {
          const id = runId(scenarioId, variant, agent, n);
          const dir = path.join(suiteDir, id);
          if (fs.existsSync(path.join(dir, 'eval', 'meta.json')) && !opts.redo) continue;
          fs.rmSync(dir, { recursive: true, force: true });
          const project = path.join(dir, 'project');
          copyDir(base, project, ['node_modules', '.ready', '.setup.log', 'components.txt']);
          linkNodeModules(base, project);
          if (variant === 'with') installHarness(scenario.harness, project);
          fs.mkdirSync(path.join(dir, 'eval'), { recursive: true });
          fs.writeFileSync(path.join(dir, 'eval', 'prompt.md'), buildPrompt(scenario, variant));
          writeJson(path.join(dir, 'eval', 'meta.json'), {
            id, scenario: scenarioId, variant, harness: variant === 'with' ? scenario.harness : null,
            agent: agent.id, model: agent.model ?? null, label: agentLabel(agent), repeat: n,
            status: 'prepared', initial_app_hash: fileHash(path.join(project, 'src', 'App.tsx')),
            prepared_at: new Date().toISOString(),
          });
          created++;
        }
      }
    }
  }
  console.log(`Suite "${suite.name}": ${created} new runs in ${suiteDir}`);
  return suiteDir;
}
