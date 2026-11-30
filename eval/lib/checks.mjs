// Static checks on the generated code. Same for "with" and "without" harness:
// the yardstick is always the design system, not what the agent happened to know.
import fs from 'node:fs';
import path from 'node:path';
import { sourceFiles } from './common.mjs';

const PALETTE = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black|white';
const COLOR_UTIL = 'bg|text|border|from|to|via|ring|fill|stroke|outline|divide|shadow|decoration|caret|placeholder';

export const RULES = [
  { id: 'off_token_colors', name: 'Colors outside the tokens', re: new RegExp(`#[0-9a-fA-F]{3,8}\\b|\\b(?:rgba?|hsla?|oklch)\\(|\\b(?:${COLOR_UTIL})-(?:${PALETTE})(?:-\\d{2,3})?(?:\\/\\d+)?\\b`, 'g') },
  // An arbitrary VARIANT (data-[state=open]:, aria-[invalid]:, group-data-[x]:, has-[...]:) is followed by ':' and is not a value.
  { id: 'arbitrary_values', name: 'Arbitrary values', re: /\b(?!aspect-)[a-z][a-z-]*-\[[^\]\s]+\](?!:)/g },
  { id: 'raw_elements', name: 'Recreated components (<button>, <input>...)', re: /<(?:button|input|select|textarea)\b/g },
  { id: 'inline_style', name: 'Inline style={{...}}', re: /style=\{\{/g },
  { id: 'generic_copy', name: 'Generic copy (Lorem, Product 1...)', re: /lorem ipsum|\bproduct \d\b|john doe|\bacme\b|example\.com|elevate your|unlock your/gi },
  { id: 'external_image', name: 'External image', re: /https?:\/\/[^"'`\s)]+\.(?:jpe?g|png|webp|avif|gif)|unsplash\.com|picsum\.photos|placehold\.(?:co|it)/gi },
  { id: 'emoji', name: 'Emoji', re: /\p{Extended_Pictographic}/gu },
  { id: 'forbidden_libs', name: 'UI/icon library outside the stack', re: /from\s+["'](?:@mui\/|@chakra-ui\/|antd|react-icons|@heroicons\/|daisyui|@tabler\/icons)/g },
  // Filled per scenario from its `brand_assets` list (regex sources, case-insensitive); never matches when the list is empty.
  { id: 'real_brand', name: 'Real brand asset or font', re: /(?!)/g },
];

// UX rules from the `ux` skill (core/ux) that are checkable in code. Counted per occurrence, scored together as "ux".
export const UX_RULES = [
  { id: 'ux_transition_all', name: 'transition: all (list the properties)', re: /\btransition-all\b|transition:\s*all\b/g },
  { id: 'ux_layout_animation', name: 'Animating layout properties (top/left/width/height/margin)', re: /\btransition-\[[^\]]*\b(?:top|left|right|bottom|width|height|margin)\b[^\]]*\]|transition(?:-property)?:\s*[^;"'`]*\b(?:top|left|width|height|margin)\b/g },
  { id: 'ux_block_paste_or_zoom', name: 'Blocks paste or browser zoom', re: /onPaste=\{[^}]*preventDefault|user-scalable\s*=\s*["']?no|maximum-scale\s*=\s*["']?1(?![.\d])/g },
  { id: 'ux_three_dots', name: 'Three dots instead of the ellipsis character', re: /[A-Za-zÀ-ſ]\.\.\.(?=\s*(?:<|["'`]|$))/g },
  { id: 'ux_click_navigation', name: 'Navigation through onClick instead of a link', re: /onClick=\{[^}]*(?:navigate\(|location\.href\s*=|window\.location\.assign|router\.push\()/g },
];
// Multi-line checks (whole file)
const INPUT_TAG = /<(?:Input|input)\b(?:[^>"'{}]|"[^"]*"|'[^']*'|\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\})*\/?>/g;

const brandRe = (list) => (list?.length ? new RegExp(list.join('|'), 'gi') : /(?!)/g);

const INFO = [
  { id: 'harness_utilities', re: /\btype-(?:display-xl|display|heading|subheading|body|caption)\b|\brounded-(?:control|card|base)\b|\bpx-gutter\b|\bmax-w-page\b/g },
  { id: 'semantic_tokens', re: /\b(?:bg|text|border|ring)-(?:background|foreground|primary|secondary|muted|accent|destructive|card|popover|border|input|ring|sale|success|highlight)(?:-foreground)?\b/g },
  { id: 'ui_imports', re: /from\s+["']@\/components\/ui\/[\w-]+["']/g },
];

export function checkCode(project, scenario = {}) {
  const rules = RULES.map((r) => (r.id === 'real_brand' ? { ...r, re: brandRe(scenario.brand_assets) } : r));
  const src = path.join(project, 'src');
  const files = sourceFiles(src, /\.(tsx|jsx|ts)$/).filter(
    (f) => !f.includes(`${path.sep}components${path.sep}ui${path.sep}`) && !f.endsWith(`${path.sep}lib${path.sep}utils.ts`)
  );
  const violations = Object.fromEntries([...RULES, ...UX_RULES].map((r) => [r.id, []]));
  violations.ux_input_autocomplete = [];
  violations.ux_reduced_motion = [];
  let animated = null, reducedMotion = false;
  const info = Object.fromEntries(INFO.map((r) => [r.id, 0]));
  const classes = new Set();
  let lines = 0;
  for (const f of files) {
    const txt = fs.readFileSync(f, 'utf8');
    const rel = path.relative(project, f).split(path.sep).join('/');
    txt.split('\n').forEach((line, i) => {
      lines++;
      for (const r of [...rules, ...UX_RULES]) {
        for (const m of line.matchAll(r.re)) violations[r.id].push({ file: rel, line: i + 1, match: m[0] });
      }
    });
    for (const m of txt.matchAll(INPUT_TAG)) {
      if (/type=["'{](?:hidden|checkbox|radio|file|range|submit|button)/.test(m[0])) continue;
      if (!/autoComplete=/.test(m[0])) violations.ux_input_autocomplete.push({ file: rel, line: txt.slice(0, m.index).split('\n').length, match: m[0].slice(0, 60) });
    }
    if (!animated) { const a = txt.match(/\banimate-(?!none)[a-z]|\btransition-(?:transform|all)\b|@keyframes/); if (a) animated = { file: rel, line: txt.slice(0, a.index).split('\n').length, match: a[0] }; }
    if (/motion-reduce:|motion-safe:|prefers-reduced-motion/.test(txt)) reducedMotion = true;
    for (const r of INFO) info[r.id] += [...txt.matchAll(r.re)].length;
    for (const m of txt.matchAll(/className=(?:"([^"]+)"|\{`([^`]+)`\}|\{cn\(([^)]*)\))/g)) {
      for (const c of (m[1] ?? m[2] ?? m[3]).split(/[\s"',]+/)) if (/^[a-z!-][\w:/.\-[\]%]*$/.test(c)) classes.add(c);
    }
  }
  if (animated && !reducedMotion) violations.ux_reduced_motion.push(animated);
  return {
    files: files.map((f) => path.relative(project, f).split(path.sep).join('/')),
    lines,
    violations,
    counts: Object.fromEntries(Object.entries(violations).map(([k, v]) => [k, v.length])),
    info,
    classes: [...classes].sort(),
  };
}
