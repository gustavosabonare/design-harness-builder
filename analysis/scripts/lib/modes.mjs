// Color mode detection in CSS text (discover.mjs on the site's stylesheets, scan-repo.mjs on a repository's styles).
// A mode is a block that re-declares CSS custom properties under a mode selector or a color-scheme media query.
// Rules in analysis/RULES.md ("Color modes"). No dependencies.

// selector patterns that mean "this block is a color mode"; the capture group is the mode name when there is one
const MODE_SELECTORS = [
  /\.(dark|light)(?![\w-])/i,                                         // .dark, .light (shadcn, Tailwind class strategy)
  /\.(?:theme|mode|is|scheme)-(dark|light|[a-z][\w-]*)(?![\w-])/i,       // .theme-dark, .mode-light
  /\[data-(?:theme|mode|color-mode|color-scheme|bs-theme|mui-color-scheme)\s*=\s*["']?([\w-]+)/i,
  /\[(?:theme|color-scheme)\s*=\s*["']?([\w-]+)/i,
];

/**
 * @param {string} css  CSS (or SCSS) text
 * @returns {{ modes: {name:string, selector:string, variables:number}[], media: {scheme:string, variables:number}[] }}
 */
export function detectModes(css) {
  const found = new Map(); // name -> { name, selector, variables }
  const media = new Map();
  // blocks: selector { body } (one level; nested media handled below)
  for (const m of css.matchAll(/([^{}@;]{1,300})\{([^{}]*)\}/g)) {
    const selector = m[1].trim();
    const vars = (m[2].match(/--[\w-]+\s*:/g) || []).length;
    if (vars < 3) continue;
    for (const re of MODE_SELECTORS) {
      const s = selector.match(re);
      if (!s) continue;
      const name = (s[1] || 'unnamed').toLowerCase();
      const prev = found.get(name);
      if (!prev || prev.variables < vars) found.set(name, { name, selector: selector.slice(0, 80), variables: vars });
      break;
    }
  }
  for (const m of css.matchAll(/@media[^{]*prefers-color-scheme\s*:\s*(dark|light)[^{]*\{([\s\S]*?)\}\s*\}/gi)) {
    const vars = (m[2].match(/--[\w-]+\s*:/g) || []).length;
    if (vars < 3) continue;
    const scheme = m[1].toLowerCase();
    if (!media.has(scheme) || media.get(scheme).variables < vars) media.set(scheme, { scheme, variables: vars });
  }
  return { modes: [...found.values()].sort((a, b) => b.variables - a.variables), media: [...media.values()] };
}

/** Merge several detectModes results (one per file) into one, keeping the largest block per mode. */
export function mergeModes(results) {
  const modes = new Map(), media = new Map();
  for (const r of results) {
    for (const m of r.modes) if (!modes.has(m.name) || modes.get(m.name).variables < m.variables) modes.set(m.name, m);
    for (const m of r.media) if (!media.has(m.scheme) || media.get(m.scheme).variables < m.variables) media.set(m.scheme, m);
  }
  return { modes: [...modes.values()], media: [...media.values()] };
}

/** One line for a report: "dark (.dark, 42 variables); system dark (prefers-color-scheme, 40 variables)" or null. */
export function describeModes(d) {
  if (!d || (!d.modes.length && !d.media.length)) return null;
  return [
    ...d.modes.map((m) => `${m.name} (\`${m.selector}\`, ${m.variables} variables)`),
    ...d.media.map((m) => `system ${m.scheme} (prefers-color-scheme, ${m.variables} variables)`),
  ].join('; ');
}
