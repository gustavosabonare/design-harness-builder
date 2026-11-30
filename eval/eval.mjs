#!/usr/bin/env node
// Design harness eval. Usage: node eval/eval.mjs <command> <suite> [--options]
import path from 'node:path';
import { listRuns, loadSuite, outDir } from './lib/common.mjs';
import { setupBase, prepare } from './lib/prepare.mjs';
import { runSuite } from './lib/run.mjs';
import { evaluate } from './lib/evaluate.mjs';
import { report } from './lib/report.mjs';

const HELP = `Usage: node eval/eval.mjs <command> [suite] [options]

Commands
  setup               installs the base project once (npm install + shadcn components)
  prepare <suite>     creates one isolated folder per run (scenario × variant × agent × repeat)
  run <suite>         runs the agents on the prepared runs
  evaluate <suite>    typecheck, build, code checks, screenshots and accessibility
  report <suite>      writes report.html and summary.csv side by side
  all <suite>         prepare + run + evaluate + report
  status <suite>      shows the state of each run

Options
  --out <folder>      where runs live (default: ../harness-eval-runs, outside the repository)
  --parallel <n>      how many runs at the same time
  --filter <regex>    only runs whose id matches the regex (run)
  --judge [claude-code]  also asks an AI judge to score the rubric (evaluate/all)
  --redo              redoes what was already done
  --no-shadcn         (setup) skips downloading shadcn components; only for testing the pipeline offline`;

const [cmd, name, ...rest] = process.argv.slice(2);
const opts = {};
const args = name?.startsWith('--') ? [name, ...rest] : rest;
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (!a.startsWith('--')) continue;
  const k = a.slice(2);
  const next = args[i + 1];
  if (next && !next.startsWith('--')) { opts[k] = next; i++; } else opts[k] = true;
}

const needSuite = () => { if (!name || name.startsWith('--')) { console.error('Pass the suite name (a file in eval/suites/).'); process.exit(1); } };

try {
  switch (cmd) {
    case 'setup': await setupBase(opts); break;
    case 'prepare': needSuite(); await prepare(name, opts); break;
    case 'run': needSuite(); await runSuite(name, opts); break;
    case 'evaluate': needSuite(); await evaluate(name, opts); break;
    case 'report': needSuite(); report(name, opts); break;
    case 'all':
      needSuite();
      await prepare(name, opts); await runSuite(name, opts); await evaluate(name, opts); report(name, opts);
      break;
    case 'status': {
      needSuite();
      const dir = path.join(outDir(opts), loadSuite(name).name);
      for (const r of listRuns(dir)) console.log(`${r.meta.status.padEnd(16)} ${r.id}`);
      break;
    }
    default: console.log(HELP);
  }
} catch (e) {
  console.error(`ERROR: ${e.message}`);
  process.exit(1);
}
