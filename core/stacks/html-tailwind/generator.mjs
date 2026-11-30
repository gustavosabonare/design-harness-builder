// FILL for the stack axis: turns contract tokens into a Tailwind CSS v4 theme for HTML prototypes (Tailwind from a CDN, no build step).
// Called by scripts/build.mjs. Knows no brand at all: contract names only.
// The theme is the SAME one the react-shadcn-tailwind stack generates (same class names, same scale, same breakpoints),
// so a prototype's layout classes port to React unchanged. On top of it, a small closed set of component classes
// (btn, input, chip...) stands in for the shadcn/ui components, one class per component.
// Output: design/tailwind-theme.js, a script that injects the theme as <style type="text/tailwindcss"> for the CDN build.
import { generate as generateReactTheme } from '../react-shadcn-tailwind/generator.mjs';

const fmt = ({ $type, $value }) => {
  if ($type === 'fontFamily') {
    const arr = Array.isArray($value) ? $value : [$value];
    return arr.map((f) => (/^[a-z-]+$/.test(f) ? f : `"${f}"`)).join(', ');
  }
  return String($value);
};

/**
 * The theme + component classes as Tailwind source CSS (what design/tailwind-theme.js injects).
 * Also used by scripts/shell.mjs to compile the self-contained skeleton shells.
 * @param {Map<string, {$type:string,$value:any}>} t  flattened tokens ("color.primary" -> token)
 * @returns {string}
 */
export function themeCss(t, o = {}) {
  const reactCss = generateReactTheme(t, o).find((f) => f.path === 'design/tokens.css').content;
  // `static`: every theme variable is emitted (not only the used ones), so plain CSS layers (a brand's
  // styles/brand.css) can rely on var(--color-*), var(--spacing), var(--radius-*), var(--text-*).
  const theme = reactCss
    .replace(/^\/\*.*\*\/\n/gm, '')
    .replace('@theme inline {', '@theme static inline {');

  const has = (k) => t.has(k);
  const overlay = has('color.overlay') ? fmt(t.get('color.overlay')) : 'rgb(0 0 0 / .4)';
  const muted = has('color.muted-foreground') ? 'var(--color-muted-foreground)' : 'inherit';
  const sub = has('type.subheading.weight') ? 'var(--text-subheading--font-weight)' : '600';
  const s = (n) => `calc(var(--spacing) * ${n})`;

  // Component classes: plain CSS on theme variables, in the components layer so page utilities
  // (layout: w-full, justify-self-start...) still apply. Names map 1:1 to shadcn/ui components (see the stack skill).
  const components = `@layer components {
  /* Button: <Button> */
  .btn {
    display: inline-flex; align-items: center; justify-content: center; gap: ${s(2)};
    height: ${s(12)}; padding-inline: ${s(6)};
    border: 1px solid transparent; border-radius: var(--radius-control);
    background: var(--color-primary); color: var(--color-primary-foreground);
    font-family: var(--font-body); font-size: var(--text-subheading); font-weight: ${sub};
    line-height: 1; white-space: nowrap; text-decoration: none; cursor: pointer;
    transition-property: background-color, border-color, color, opacity;
    transition-duration: var(--duration-fast, 150ms); transition-timing-function: var(--ease-standard, ease);
  }
  .btn:hover { opacity: .8; }
  .btn svg { width: ${s(5)}; height: ${s(5)}; flex-shrink: 0; }
  .btn:disabled, .btn[aria-disabled="true"] { opacity: .5; pointer-events: none; }
  .btn-secondary { background: var(--color-secondary); color: var(--color-secondary-foreground); border-color: var(--color-input); }
  .btn-secondary:hover { opacity: 1; border-color: var(--color-foreground); }
  .btn-outline { background: transparent; color: inherit; border-color: var(--color-input); }
  .btn-outline:hover { opacity: 1; border-color: var(--color-foreground); }
  .btn-ghost { background: transparent; color: inherit; }
  .btn-ghost:hover { opacity: 1; background: var(--color-accent); color: var(--color-accent-foreground); }
  .btn-link { background: transparent; color: inherit; padding-inline: 0; height: auto; text-decoration: underline; text-underline-offset: 4px; }
  .btn-destructive { background: var(--color-destructive); color: var(--color-primary-foreground); }
  .btn-sm { height: ${s(9)}; padding-inline: ${s(4)}; font-size: var(--text-caption); }
  .btn-lg { height: ${s(14)}; padding-inline: ${s(8)}; }
  .btn-icon { width: ${s(12)}; padding-inline: 0; }
  .btn-sm.btn-icon { width: ${s(9)}; }

  /* Label + Input / Select: <Label>, <Input>, <Select> */
  .field { display: grid; gap: ${s(2)}; }
  .label { font-size: var(--text-caption); font-weight: ${sub}; }
  .input, .select {
    height: ${s(12)}; width: 100%; padding-inline: ${s(4)};
    border: 1px solid var(--color-input); border-radius: var(--radius-base);
    background: var(--color-background); color: var(--color-foreground); font: inherit;
  }
  .input:focus-visible, .select:focus-visible { outline: 2px solid var(--color-ring); outline-offset: 0; }
  .input[aria-invalid="true"], .select[aria-invalid="true"] { border-color: var(--color-destructive); }
  .input-pill { border-radius: var(--radius-control); border-color: transparent; background: var(--color-muted); }
  .field-error { color: var(--color-destructive); font-size: var(--text-caption); }

  /* Checkbox: <Checkbox> + <Label> */
  .check { display: inline-flex; align-items: center; gap: ${s(2)}; min-height: ${s(10)}; cursor: pointer; }
  .check input { width: ${s(5)}; height: ${s(5)}; accent-color: var(--color-primary); }

  /* ToggleGroupItem / RadioGroupItem shown as a chip */
  .chip {
    display: inline-flex; align-items: center; justify-content: center; min-height: ${s(10)}; padding-inline: ${s(4)};
    border: 1px solid var(--color-input); border-radius: var(--radius-control);
    background: var(--color-secondary); color: var(--color-secondary-foreground); font: inherit; cursor: pointer;
  }
  .chip[aria-pressed="true"], .chip[aria-checked="true"] { background: var(--color-primary); color: var(--color-primary-foreground); border-color: var(--color-primary); }
  .chip:disabled { opacity: .4; text-decoration: line-through; cursor: not-allowed; }

  /* Badge: <Badge> */
  .badge { display: inline-flex; align-items: center; padding: ${s(1)} ${s(2)}; border-radius: var(--radius-base); background: var(--color-muted); font-size: var(--text-caption); }

  /* AspectRatio placeholder and Skeleton */
  .media { aspect-ratio: 1 / 1; width: 100%; background: var(--color-muted); border-radius: var(--radius-card); }
  .media-wide { aspect-ratio: 16 / 9; }
  .media-portrait { aspect-ratio: 4 / 5; }
  .skeleton { background: var(--color-muted); border-radius: var(--radius-base); animation: skeleton-pulse 1.5s ease-in-out infinite; }

  /* Accordion: <details> inside .accordion */
  .accordion > details { border-bottom: 1px solid var(--color-border); }
  .accordion summary { display: flex; justify-content: space-between; align-items: center; min-height: ${s(12)}; cursor: pointer; list-style: none; font-weight: ${sub}; }
  .accordion summary::-webkit-details-marker { display: none; }
  .accordion summary::after { content: "+"; }
  .accordion details[open] > summary::after { content: "\\2212"; }
  .accordion-content { padding-bottom: ${s(4)}; display: grid; gap: ${s(3)}; }

  /* Sheet and Dialog: <dialog class="sheet"> / <dialog class="modal"> */
  dialog.sheet, dialog.modal { border: 0; background: var(--color-background); color: var(--color-foreground); }
  dialog.sheet { margin: 0 0 0 auto; height: 100svh; max-height: none; width: min(100vw, ${s(96)}); padding: ${s(6)}; }
  dialog.sheet-left { margin: 0 auto 0 0; }
  dialog.modal { border-radius: var(--radius-base); padding: ${s(6)}; width: min(100vw - ${s(8)}, ${s(128)}); }
  /* ::backdrop does not inherit :root variables in every browser, so the value is written out */
  dialog::backdrop { background: ${overlay}; }

  /* Breadcrumb, Pagination, Separator */
  .breadcrumb { display: flex; flex-wrap: wrap; gap: ${s(2)}; list-style: none; padding: 0; font-size: var(--text-caption); color: ${muted}; }
  .breadcrumb li + li::before { content: "/"; margin-right: ${s(2)}; }
  .breadcrumb [aria-current="page"] { color: var(--color-foreground); }
  .pagination { display: flex; gap: ${s(2)}; list-style: none; padding: 0; }
  .separator { border: 0; border-top: 1px solid var(--color-border); }
}

@keyframes skeleton-pulse { 50% { opacity: .5; } }

@layer base {
  :focus-visible { outline: 2px solid var(--color-ring); outline-offset: 2px; }
  a { color: inherit; }
}
`;

  // Colors read the shadcn variables (--primary, --background...), not the theme aliases (--color-*): a section that
  // remaps --background (a brand surface) then recolors these classes too, as it does in React.
  return `${theme.trim()}\n\n${components.replaceAll('var(--color-', 'var(--')}`;
}

/**
 * @param {Map<string, {$type:string,$value:any}>} t  flattened tokens ("color.primary" -> token)
 * @returns {{path:string, content:string}[]}
 */
export function generate(t, o = {}) {
  const css = themeCss(t, o);
  const js = `/* GENERATED by scripts/build.mjs from design/tokens.json. Do not edit: rebuild. */
/* Load it in <head> BEFORE the Tailwind CDN script:
   <script src="design/tailwind-theme.js"></script>
   <script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>
   It adds the harness theme (same classes as the React stack) and the component classes as Tailwind source. */
(function () {
  var style = document.createElement("style");
  style.type = "text/tailwindcss";
  style.setAttribute("data-harness", "theme");
  style.textContent = ${JSON.stringify(css)};
  document.head.appendChild(style);
})();
`;
  return [{ path: 'design/tailwind-theme.js', content: js }];
}
