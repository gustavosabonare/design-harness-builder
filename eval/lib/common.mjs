import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const EVAL_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(EVAL_DIR, '..');
export const WIN = process.platform === 'win32';

export const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
export const writeJson = (f, d) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(d, null, 2) + '\n');
};

/** Where runs live. Outside the repository by default, so the agent cannot find the harness by walking up folders. */
export function outDir(opts) {
  return path.resolve(opts.out ?? process.env.HARNESS_EVAL_OUT ?? path.join(ROOT, '..', 'harness-eval-runs'));
}

export function loadSuite(name) {
  const f = path.join(EVAL_DIR, 'suites', `${name}.json`);
  if (!fs.existsSync(f)) throw new Error(`suite not found: eval/suites/${name}.json`);
  return readJson(f);
}

export const loadScenario = (id) => readJson(path.join(EVAL_DIR, 'scenarios', `${id}.json`));
export const loadAgent = (id) => readJson(path.join(EVAL_DIR, 'agents', `${id}.json`));

/** Run folder name: <scenario>__<variant>__<agent>[-<model>]__r<n> */
export const agentLabel = (a) => [a.label ?? a.id, a.model].filter(Boolean).join('-').replace(/[^\w.-]+/g, '_');
export const runId = (scenario, variant, agent, n) => `${scenario}__${variant}__${agentLabel(agent)}__r${n}`;

export function listRuns(suiteDir) {
  if (!fs.existsSync(suiteDir)) return [];
  return fs
    .readdirSync(suiteDir)
    .filter((d) => fs.existsSync(path.join(suiteDir, d, 'eval', 'meta.json')))
    .sort()
    .map((d) => ({ id: d, dir: path.join(suiteDir, d), meta: readJson(path.join(suiteDir, d, 'eval', 'meta.json')) }));
}

export const saveMeta = (run) => writeJson(path.join(run.dir, 'eval', 'meta.json'), run.meta);

export function copyDir(from, to, skip = []) {
  fs.mkdirSync(to, { recursive: true });
  for (const item of fs.readdirSync(from, { withFileTypes: true })) {
    if (skip.includes(item.name)) continue;
    const s = path.join(from, item.name);
    const d = path.join(to, item.name);
    if (item.isDirectory()) copyDir(s, d, skip);
    else fs.copyFileSync(s, d);
  }
}

/** npm/npx shipped next to the running node binary, so they can be run as plain JS without any .cmd shim. */
function npmScript(cmd) {
  if (cmd !== 'npm' && cmd !== 'npx') return null;
  const f = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', `${cmd}-cli.js`);
  if (fs.existsSync(f)) return f;
  const unix = path.join(path.dirname(process.execPath), '..', 'lib', 'node_modules', 'npm', 'bin', `${cmd}-cli.js`);
  return fs.existsSync(unix) ? unix : null;
}

/** Folders where agent CLIs are usually installed even when they are not on PATH. */
function extraDirs() {
  const home = os.homedir();
  return [
    path.join(home, '.local', 'bin'), // Claude Code native installer (Windows, macOS, Linux)
    path.join(home, '.claude', 'local'), // older Claude Code local installs
    process.env.APPDATA && path.join(process.env.APPDATA, 'npm'), // npm -g on Windows
    path.join(home, '.npm-global', 'bin'),
    '/usr/local/bin',
    '/opt/homebrew/bin',
  ].filter(Boolean);
}

/**
 * Full path of a command, searching PATH and then the usual install folders (with PATHEXT on Windows).
 * Returns null when it cannot be found.
 */
export function resolveCommand(cmd) {
  if (npmScript(cmd)) return npmScript(cmd);
  if (path.isAbsolute(cmd)) return fs.existsSync(cmd) ? cmd : null;
  const exts = WIN ? (process.env.PATHEXT ?? '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean) : [''];
  const dirs = [...(process.env.PATH ?? '').split(path.delimiter).filter(Boolean), ...extraDirs()];
  for (const dir of dirs) {
    for (const ext of exts) {
      const f = path.join(dir, cmd + ext);
      if (fs.existsSync(f) && fs.statSync(f).isFile()) return f;
    }
  }
  return null;
}

const whichWin = (cmd) => resolveCommand(cmd) ?? cmd;

// cmd.exe quoting: every argument in double quotes, inner quotes doubled. Safe for & | < > ^ ( ) inside quotes.
const cmdQuote = (a) => `"${String(a).replace(/"/g, '""')}"`;

/**
 * Builds a spawn call that never uses `shell: true` (no DEP0190 warning, no argument concatenation).
 * - npm/npx: run their JS entry point with the current node.
 * - Windows .cmd/.bat shims (claude.cmd, codex.cmd...): cmd.exe /d /s /c with the full path and quoted args.
 */
function spawnSpec(cmd, args) {
  const script = npmScript(cmd);
  if (script) return { file: process.execPath, args: [script, ...args], extra: {} };
  if (!WIN) return { file: resolveCommand(cmd) ?? cmd, args, extra: {} };
  const full = whichWin(cmd);
  if (/\.(cmd|bat)$/i.test(full)) {
    const line = [full, ...args].map(cmdQuote).join(' ');
    return { file: process.env.ComSpec ?? 'cmd.exe', args: ['/d', '/s', '/c', `"${line}"`], extra: { windowsVerbatimArguments: true } };
  }
  return { file: full, args, extra: {} };
}

function killTree(child) {
  if (WIN) spawn('taskkill', ['/pid', String(child.pid), '/T', '/F']);
  else child.kill('SIGTERM');
}

/** Runs a command with a timeout, optional stdin and a log file. */
export function exec(cmd, args, { cwd, input, timeoutMs = 0, log } = {}) {
  return new Promise((resolve) => {
    const start = Date.now();
    const spec = spawnSpec(cmd, args);
    const child = spawn(spec.file, spec.args, {
      cwd,
      env: { ...process.env, CI: '1', FORCE_COLOR: '0' },
      windowsHide: true,
      ...spec.extra,
    });
    let output = '';
    const write = (b) => {
      output += b;
      if (log) fs.appendFileSync(log, b);
    };
    child.stdout.on('data', write);
    child.stderr.on('data', write);
    let timedOut = false;
    const timer = timeoutMs
      ? setTimeout(() => {
          timedOut = true;
          killTree(child);
        }, timeoutMs)
      : null;
    child.on('error', (e) => write(`\n[failed to start] ${e.message}\n`));
    child.on('close', (code) => {
      if (timer) clearTimeout(timer);
      resolve({ code: timedOut ? 'timeout' : code, output, ms: Date.now() - start });
    });
    if (input != null) child.stdin.end(input);
    else child.stdin.end();
  });
}

/** Runs tasks with at most n at the same time. */
export async function inParallel(items, n, fn) {
  const queue = [...items];
  const workers = Array.from({ length: Math.max(1, n) }, async () => {
    while (queue.length) await fn(queue.shift());
  });
  await Promise.all(workers);
}

export function sourceFiles(dir, filter = /\.(tsx?|jsx?|css)$/) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, item.name);
    if (item.isDirectory()) out.push(...sourceFiles(p, filter));
    else if (filter.test(item.name)) out.push(p);
  }
  return out;
}
