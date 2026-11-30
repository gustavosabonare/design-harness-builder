import fs from 'node:fs';
import path from 'node:path';
import { EVAL_DIR, copyDir, exec, inParallel, listRuns, loadAgent, loadSuite, outDir, resolveCommand, saveMeta } from './common.mjs';

async function runOne(run) {
  const { meta } = run;
  const cfg = loadAgent(meta.agent);
  const project = path.join(run.dir, 'project');
  const promptFile = path.join(run.dir, 'eval', 'prompt.md');
  const prompt = fs.readFileSync(promptFile, 'utf8');
  const log = path.join(run.dir, 'eval', 'agent.log');

  if (cfg.type === 'manual') {
    meta.status = 'awaiting-manual';
    saveMeta(run);
    console.log(`\n[manual] ${meta.id}\n  Open the folder: ${project}\n  Paste the prompt from: ${promptFile}\n  Then run: node eval/eval.mjs evaluate <suite>`);
    return;
  }

  if (cfg.type === 'copy') {
    const from = path.join(EVAL_DIR, cfg.from.replace('{variant}', meta.variant).replace('{scenario}', meta.scenario));
    copyDir(from, project);
    Object.assign(meta, { status: 'ran', exit_code: 0, duration_s: 0, ran_at: new Date().toISOString() });
    saveMeta(run);
    console.log(`[ok] ${meta.id} (fixture copied)`);
    return;
  }

  const [cmd, ...args] = cfg.command;
  if (meta.model && cfg.model_args) args.push(...cfg.model_args.map((a) => a.replace('{model}', meta.model)));
  console.log(`[running] ${meta.id} ...`);
  fs.writeFileSync(log, `$ ${cmd} ${args.join(' ')}\n\n`);
  meta.status = 'running';
  saveMeta(run);
  const r = await exec(cmd, args, {
    cwd: project,
    input: cfg.input === 'stdin' ? prompt : undefined,
    timeoutMs: (cfg.timeout_min ?? 25) * 60_000,
    log,
  });
  Object.assign(meta, {
    status: r.code === 0 ? 'ran' : 'failed',
    exit_code: r.code,
    duration_s: Math.round(r.ms / 1000),
    ran_at: new Date().toISOString(),
  });
  // Claude Code with --output-format json reports cost and turns at the end of its output.
  const json = r.output.trim().split('\n').reverse().find((l) => l.startsWith('{') && l.includes('"result"'));
  if (json) {
    try {
      const j = JSON.parse(json);
      Object.assign(meta, { cost_usd: j.total_cost_usd ?? j.cost_usd ?? null, turns: j.num_turns ?? null });
    } catch {}
  }
  saveMeta(run);
  console.log(`[${meta.status}] ${meta.id} in ${meta.duration_s}s`);
}

export async function runSuite(suiteName, opts) {
  const suite = loadSuite(suiteName);
  const suiteDir = path.join(outDir(opts), suite.name);
  const pending = listRuns(suiteDir).filter(
    // "running" at start means a previous eval was interrupted (only one eval runs per suite), so it runs again.
    (r) => ['prepared', 'running'].includes(r.meta.status) || (opts.redo && r.meta.status === 'failed')
  );
  const filter = opts.filter ? new RegExp(opts.filter) : null;
  const targets = filter ? pending.filter((r) => filter.test(r.id)) : pending;
  // Fail fast if an agent CLI is missing, instead of producing empty runs.
  for (const agentId of new Set(targets.map((r) => r.meta.agent))) {
    const cfg = loadAgent(agentId);
    if (cfg.type !== 'cli') continue;
    if (!resolveCommand(cfg.command[0])) {
      throw new Error(
        `"${cfg.command[0]}" (agent ${agentId}) was not found on PATH or in the usual install folders.\n` +
        `  Check that "${cfg.command[0]} --version" works in this same terminal, or put the full path in eval/agents/${agentId}.json ("command"[0]).\n` +
        `  Or remove the agent from the suite.`
      );
    }
  }
  const parallel = Number(opts.parallel ?? suite.parallel ?? 1);
  console.log(`${targets.length} pending runs (parallel ${parallel})`);
  await inParallel(targets, parallel, runOne);
}
