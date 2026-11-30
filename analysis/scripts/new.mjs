#!/usr/bin/env node
// Step 1 (automatic): starts the extraction workspace of a new design system.
// Usage: node analysis/scripts/new.mjs <ds> [<home-url>] [--repo=<local folder>] [--pages=<url>,<url>] [--name="Brand name"] [--portal=<id>]
//        [--portal-type=institutional|store|news|app|dashboard] [--viewports=1440,1024,390] [--locale=pt-BR] [--force]
// Creates design-systems/<ds>/_extraction/intake.json. Edit it to add pages or cookie-banner selectors (dismiss).
// A site URL, a code repository (an application or a design system), or both: at least one.
import fs from 'node:fs';
import path from 'node:path';
import { args, dsId, exDir, fail, writeJSON, slugOf, today, ROOT } from './lib/common.mjs';

const { pos, opt } = args();
const ds = dsId(pos, 'new.mjs');
const home = pos[1];
const repo = opt.repo ? path.resolve(String(opt.repo)) : null;
if (home && !/^(https?|file):\/\//.test(home)) fail('the site URL must start with https://, http:// or file://');
if (!home && !repo) fail('pass the site URL, the repository folder, or both. E.g.: node analysis/scripts/new.mjs acme https://www.acme.com/ --repo=../acme-web');
if (repo && !fs.existsSync(repo)) fail(`repository folder not found: ${repo} (clone it first: git clone --depth 1 <url> <folder>)`);
const f = exDir(ds, 'intake.json');
if (fs.existsSync(f) && !opt.force) fail(`${path.relative(ROOT, f)} already exists (use --force to replace it)`);

const urls = [home, ...String(opt.pages || '').split(',').map((s) => s.trim())].filter(Boolean);
const seen = new Set();
const pages = urls.map((url) => {
  let slug = slugOf(url);
  while (seen.has(slug)) slug += '-2';
  seen.add(slug);
  return { slug, url };
});

const intake = {
  $comment: 'Input of the extraction pipeline (analysis/README.md). Pages: the home plus 1-3 inner pages that show the main components (product, article, form). dismiss: Playwright selectors clicked before capture (cookie banners).',
  design_system: ds,
  name: opt.name || ds,
  source: home || null,
  repo,
  created: today(),
  portal: opt.portal || 'main',
  portal_type: opt['portal-type'] || 'institutional',
  locale: opt.locale || null,
  viewports: String(opt.viewports || '1440,390').split(',').map(Number).filter(Boolean),
  pages,
  dismiss: [],
  notes: '',
};
writeJSON(f, intake);
console.log(`created ${path.relative(ROOT, f)} with ${pages.length} page(s) x ${intake.viewports.length} viewport(s).`);
if (home) console.log(`Next: node analysis/scripts/discover.mjs ${ds}   (step 2, analysis/steps/02-discover.md)`);
if (repo) console.log(`${home ? 'Also' : 'Next'}: node analysis/scripts/scan-repo.mjs ${ds}   (step 2b, analysis/steps/02b-repository.md)`);
