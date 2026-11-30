// Installs shadcn/ui components straight from the public registry, without the shadcn CLI.
// Why: the CLI shells out to npm in a way that breaks on some Windows setups (npm.cmd resolves
// its own path to the project folder). Here we download the same registry items, write the files,
// and install their npm dependencies ourselves.
import fs from 'node:fs';
import path from 'node:path';

const REGISTRY = 'https://ui.shadcn.com/r/styles/{style}/{name}.json';

/** Registry import paths → project aliases (same rewrite the CLI does with the default components.json). */
function rewriteImports(src) {
  return src
    .replace(/@\/registry\/[^/"']+\/ui\//g, '@/components/ui/')
    .replace(/@\/registry\/[^/"']+\/components\//g, '@/components/')
    .replace(/@\/registry\/[^/"']+\/hooks\//g, '@/hooks/')
    .replace(/@\/registry\/[^/"']+\/lib\//g, '@/lib/');
}

function targetFor(file) {
  if (file.target) return file.target.replace(/^~\//, '');
  const name = path.basename(file.path);
  switch (file.type) {
    case 'registry:hook': return `src/hooks/${name}`;
    case 'registry:lib': return `src/lib/${name}`;
    default: return `src/components/ui/${name}`;
  }
}

async function fetchItem(ref, style, fetchImpl) {
  const url = /^https?:\/\//.test(ref) ? ref : REGISTRY.replace('{style}', style).replace('{name}', ref);
  const res = await fetchImpl(url);
  if (!res.ok) throw new Error(`registry ${url} answered ${res.status}`);
  return res.json();
}

/**
 * Resolves the components and their registry dependencies, writes the files into `projectDir`
 * and returns the npm packages they need.
 */
export async function addComponents(projectDir, names, { style = 'new-york-v4', fetchImpl = fetch, log = () => {} } = {}) {
  const seen = new Set();
  const deps = new Set();
  const devDeps = new Set();
  const queue = [...names];
  while (queue.length) {
    const ref = queue.shift();
    if (seen.has(ref)) continue;
    seen.add(ref);
    const item = await fetchItem(ref, style, fetchImpl);
    log(`registry: ${item.name ?? ref}\n`);
    (item.dependencies ?? []).forEach((d) => deps.add(d));
    (item.devDependencies ?? []).forEach((d) => devDeps.add(d));
    for (const r of item.registryDependencies ?? []) if (!seen.has(r)) queue.push(r);
    for (const file of item.files ?? []) {
      if (!file.content) continue;
      const target = path.join(projectDir, targetFor(file));
      if (/[\\/]lib[\\/]utils\.ts$/.test(target) && fs.existsSync(target)) continue; // keep the project's cn()
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, rewriteImports(file.content));
    }
  }
  return { deps: [...deps], devDeps: [...devDeps], items: [...seen] };
}
