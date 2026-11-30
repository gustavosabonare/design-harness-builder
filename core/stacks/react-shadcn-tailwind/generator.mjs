// FILL for the stack axis: turns contract tokens into CSS for Tailwind v4 + shadcn/ui.
// Called by scripts/build.mjs. Knows no brand at all: contract names only.

const fmt = ({ $type, $value }) => {
  if ($type === 'fontFamily') {
    const arr = Array.isArray($value) ? $value : [$value];
    return arr.map((f) => (/^[a-z-]+$/.test(f) ? f : `"${f}"`)).join(', ');
  }
  if ($type === 'cubicBezier' && Array.isArray($value)) return `cubic-bezier(${$value.join(', ')})`;
  return String($value);
};

/**
 * @param {Map<string, {$type:string,$value:any}>} t  flattened tokens ("color.primary" -> token), default mode
 * @param {{defaultMode?:string, defaultScheme?:string, followSystem?:boolean,
 *          modes?:{name:string, scheme?:string, tokens:Map<string,{$type:string,$value:any}>}[]}} [o]
 *        color modes (light, dark...): each mode's `tokens` holds only the colors that change in it
 * @returns {{path:string, content:string}[]}
 */
export function generate(t, o = {}) {
  const root = [];
  const theme = [];
  const utils = [];
  const get = (k) => (t.has(k) ? fmt(t.get(k)) : null);

  for (const [k, tok] of t) {
    const v = fmt(tok);
    let m;
    if ((m = k.match(/^color\.(.+)$/))) {
      root.push(`  --${m[1]}: ${v};`);
      theme.push(`  --color-${m[1]}: var(--${m[1]});`);
    } else if ((m = k.match(/^brand\.color\.(.+)$/))) {
      root.push(`  --brand-${m[1]}: ${v};`);
      theme.push(`  --color-brand-${m[1]}: var(--brand-${m[1]});`);
    } else if ((m = k.match(/^font\.(.+)$/))) {
      theme.push(`  --font-${m[1]}: ${v};`);
    } else if ((m = k.match(/^radius\.(.+)$/))) {
      theme.push(`  --radius-${m[1]}: ${v};`);
    } else if ((m = k.match(/^shadow\.(.+)$/))) {
      theme.push(`  --shadow-${m[1]}: ${v};`);
    } else if ((m = k.match(/^motion\.ease-(.+)$/))) {
      theme.push(`  --ease-${m[1]}: ${v};`);
    } else if ((m = k.match(/^motion\.(duration-.+)$/))) {
      root.push(`  --${m[1]}: ${v};`);
    }
  }

  // shadcn expects --radius
  if (t.has('radius.base')) root.push(`  --radius: ${get('radius.base')};`);
  if (t.has('space.unit')) theme.push(`  --spacing: ${get('space.unit')};`);
  if (t.has('layout.max-width')) theme.push(`  --container-page: ${get('layout.max-width')};`);
  if (t.has('layout.gutter')) {
    root.push(`  --layout-gutter: ${get('layout.gutter')};`);
    utils.push(`@utility px-gutter {\n  padding-inline: var(--layout-gutter);\n}`);
  }

  // Type scale: text-<role> (size + line height + tracking + weight)
  // and type-<role> (all of that + family + case). display-* roles use font.display by default.
  const roles = [...new Set([...t.keys()].filter((k) => k.startsWith('type.')).map((k) => k.split('.')[1]))];
  for (const p of roles) {
    const s = (x) => get(`type.${p}.${x}`);
    if (s('size')) theme.push(`  --text-${p}: ${s('size')};`);
    if (s('line-height')) theme.push(`  --text-${p}--line-height: ${s('line-height')};`);
    if (s('tracking')) theme.push(`  --text-${p}--letter-spacing: ${s('tracking')};`);
    if (s('weight')) theme.push(`  --text-${p}--font-weight: ${s('weight')};`);
    const family = s('font') ?? (p.startsWith('display') ? 'display' : 'body');
    const lines = [
      `  font-family: var(--font-${family});`,
      `  font-size: var(--text-${p});`,
      s('line-height') && `  line-height: var(--text-${p}--line-height);`,
      s('tracking') && `  letter-spacing: var(--text-${p}--letter-spacing);`,
      s('weight') && `  font-weight: var(--text-${p}--font-weight);`,
      s('case') && s('case') !== 'none' && `  text-transform: ${s('case')};`,
    ].filter(Boolean);
    utils.push(`@utility type-${p} {\n${lines.join('\n')}\n}`);
  }

  // ---------- color modes ----------
  // The default mode lives in :root. Every other mode is a class (and a data-mode value) on <html>, or on any element
  // whose subtree should use it: the same color variables get other values, so components never need a dark: variant.
  const modes = o.modes ?? [];
  const colorVar = (k) => {
    const m = k.match(/^brand\.color\.(.+)$/) ?? k.match(/^color\.(.+)$/);
    return m ? (k.startsWith('brand.') ? `--brand-${m[1]}` : `--${m[1]}`) : null;
  };
  const colorLines = (map, pad = '  ') => [...map].filter(([k]) => colorVar(k)).map(([k, tok]) => `${pad}${colorVar(k)}: ${fmt(tok)};`);
  const sel = (name) => `.${name}, [data-mode="${name}"]`;
  const block = (selector, scheme, lines) => `${selector} {\n${scheme ? `  color-scheme: ${scheme};\n` : ''}${lines.join('\n')}\n}`;
  const modeCss = [];
  if (modes.length && o.defaultMode) {
    // the default mode again as a class, so a block of it can sit inside another mode
    modeCss.push(block(sel(o.defaultMode), o.defaultScheme, colorLines(t)));
    for (const m of modes) modeCss.push(block(sel(m.name), m.scheme, colorLines(m.tokens)));
    const sys = modes.find((m) => m.scheme && m.scheme !== o.defaultScheme);
    if (o.followSystem && sys) {
      modeCss.push(`@media (prefers-color-scheme: ${sys.scheme}) {\n  :root:not(.${o.defaultMode}):not([data-mode]) {\n    color-scheme: ${sys.scheme};\n${colorLines(sys.tokens, '    ').join('\n')}\n  }\n}`);
    }
    for (const name of [o.defaultMode, ...modes.map((m) => m.name)]) {
      modeCss.push(`@custom-variant ${name} (&:where(.${name}, .${name} *, [data-mode="${name}"], [data-mode="${name}"] *));`);
    }
  }

  const css = `/* GENERATED by scripts/build.mjs from design/tokens.json. Do not edit: rebuild. */
/* Import this file in globals.css right after @import "tailwindcss". */
${modes.length ? `/* Color modes: ${[o.defaultMode, ...modes.map((m) => m.name)].join(', ')} (default: ${o.defaultMode}). Switch with class="<mode>" or data-mode="<mode>" on <html>. */\n` : ''}
:root {
${o.defaultScheme && modes.length ? `  color-scheme: ${o.defaultScheme};\n` : ''}${root.join('\n')}
}
${modeCss.length ? `\n${modeCss.join('\n\n')}\n` : ''}
@theme inline {
${theme.join('\n')}
}

${utils.join('\n\n')}

@layer base {
  * {
    @apply border-border outline-ring/50;
  }
  body {
    @apply bg-background text-foreground font-body text-body;
  }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      transition-duration: 0ms !important;
      animation-duration: 0ms !important;
    }
  }
}
`;
  return [{ path: 'design/tokens.css', content: css }];
}
