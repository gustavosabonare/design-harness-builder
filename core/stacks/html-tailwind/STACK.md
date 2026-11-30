---
name: stack-html-tailwind
description: How to build fast page prototypes in plain HTML + Tailwind CSS v4 (from a CDN, no build step) using the harness theme and component classes. Always use it when writing or changing UI code in this project.
---

<!-- FILL: from blueprints/stack/STACK.template.md. Never names a brand: contract tokens only.
     Meant for fast, faithful prototypes (vibe coding), not production. The theme and the layout classes are the
     same as the react-shadcn-tailwind stack, so a prototype ports to React by swapping component classes for components. -->

# Stack: HTML + Tailwind CSS (prototypes)

## Project prerequisites

- One `.html` file per page, opened directly in the browser or with any static server. No npm, no bundler, no framework. Needs internet (Tailwind comes from a CDN).
- This is a **prototype** stack: fast to write, faithful to the design system, not for production.
- Every page has, in this order, in `<head>`:

```html
<script src="design/tailwind-theme.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>
```

- If the design system supplies a stylesheet layer in this skill's `references/` (a file marked `stack-only`, e.g. `brand.css`), copy it to `styles/` and add `<link rel="stylesheet" href="styles/<file>.css">` after the two scripts.
- Logo, fonts and icons: exactly as the `assets` skill says (the `<head>` tags for fonts, the logo file or text, the icon library). Icons are inline SVG with `stroke="currentColor"` (or `fill`), `aria-hidden="true"`, sized with `size-4`/`size-5`. No icon fonts, no other icon set.
- JavaScript: only small inline vanilla scripts for behavior (open a `dialog`, toggle `aria-pressed`, filter local data). No libraries.

## Where the tokens go

`design/tailwind-theme.js` is **generated** from `design/tokens.json`. It holds the Tailwind theme (the same one the React stack uses) and the component classes. Never edit it; never copy values out of it.

| Token | Class |
|---|---|
| `color.<name>` | `bg-<name>`, `text-<name>`, `border-<name>` (e.g. `bg-primary text-primary-foreground`) |
| `brand.color.<name>` | `bg-brand-<name>` (only if DESIGN.md allows it) |
| `font.display` / `font.body` | `font-display` / `font-body` |
| `type.<role>` | `type-<role>`: family + size + leading + weight + case. **Prefer this one.** |
| | `text-<role>`: size/leading/weight only, when the family is already right |
| `radius.control` / `radius.card` / `radius.base` | `rounded-control` / `rounded-card` / `rounded-base` |
| `space.unit` | Regular Tailwind scale (`p-4` = 4 × unit, `gap-6`, `mt-12`) |
| `layout.max-width` + `layout.gutter` | Page width: `mx-auto max-w-page px-6 lg:px-gutter` |
| `motion.ease-standard` | `ease-standard` |
| `motion.duration-fast` / `-base` | `duration-(--duration-fast)` / `duration-(--duration-base)` |

Breakpoints are Tailwind's defaults, the same as the React stack: `md:` (768px), `lg:` (1024px), `xl:` (1280px).

## Components

Closed list. Templates name components generically (in parentheses); this is how each one is written here, and the right column is what it becomes when the page is ported to React. Use the native element **with** the class. Do not invent new component classes and do not rebuild these with utilities.

| Need | Use | Do not use | In React |
|---|---|---|---|
| Page shell (header, navigation, sidebar, footer) | The markup from the `skeleton-*` skill, copied as-is | a header, nav or footer drawn in the page | skeleton component |
| Action (Button) | `<button class="btn">` (variants `btn-secondary`, `btn-outline`, `btn-ghost`, `btn-link`, `btn-destructive`; sizes `btn-sm`, `btn-lg`, `btn-icon`). A link that looks like a button: `<a class="btn …">` | `div` with `onclick`, `<button>` styled with utilities | `Button` (`variant`, `size`; `asChild` for links) |
| Text field (Input + Label) | `<div class="field"><label class="label" for>…</label><input class="input"></div>` (`input-pill` for search) | `<input>` without a label | `Label` + `Input` |
| Choice in a long list / sorting (Select, DropdownMenu) | `<select class="select">` inside `.field` | custom dropdown in JS | `Select` |
| Multiple choice (Checkbox) | `<label class="check"><input type="checkbox"> …</label>` | hand-drawn check icons | `Checkbox` + `Label` |
| Single choice in a short list, sizes (ToggleGroup, RadioGroup) | `<button class="chip" aria-pressed>` in a `role="group"` with `aria-label` | loose `div`s | `ToggleGroup` / `RadioGroup` |
| Collapsible groups (Accordion) | `<div class="accordion"><details><summary>…</summary><div class="accordion-content">…</div></details></div>` | hand-made toggles | `Accordion` |
| Side panel / filters on mobile (Sheet) | `<dialog class="sheet">` (`sheet-left`) opened with `showModal()` | absolutely positioned `div` | `Sheet` |
| Modal (Dialog) | `<dialog class="modal">` | — | `Dialog` |
| Short badge (Badge) | `<span class="badge">` | `span` with an arbitrary color | `Badge` |
| Image placeholder (AspectRatio) | `<div class="media" role="img" aria-label="…">` (`media-wide`, `media-portrait`) | external images, `padding-top` hack | `AspectRatio` + `bg-muted` div |
| Loading (Skeleton) | `<div class="skeleton h-4 w-32" aria-hidden="true">` with the shape of the content | generic spinner | `Skeleton` |
| Trail (Breadcrumb) | `<nav aria-label="Breadcrumb"><ol class="breadcrumb">` | — | `Breadcrumb` |
| Divider (Separator) | `<hr class="separator">` | `<hr>` with its own color | `Separator` |
| Page navigation (Pagination) | `<nav aria-label="Pagination"><ol class="pagination">` with `btn` links, or one `btn btn-secondary` "Load more" | — | `Pagination` |

Composite pieces (e.g. product card) follow the files in this skill's `references/` folder when the design system or the portal supplies them: same markup, same classes.

## Brand variants

The look of the component classes comes from the tokens (and, when the design system supplies one, its `stack-only` stylesheet layer). If a page needs another look, it is a missing variant: say so, do not restyle `.btn` with utilities in the page.

## Color modes

If `design/tokens.json` lists modes (`$extensions.modes`, e.g. light and dark), they are all in this harness and
`design/tailwind-theme.js` already switches them: the same token names get other values under `class="dark"` (or
`data-mode="dark"`) on `<html>`. So:

- Write every page once, with tokens only. Never pick colors per mode and never use `dark:` for colors.
- To switch, set the class (or `data-mode`) on `<html>`; a block that must stay in one mode carries the class itself.
- `dark:` (or `light:`) is allowed only for things that are not colors: swapping the logo variant from the `assets`
  skill, or an image made for that mode.
- Check every page in every mode before you finish.

A **band tone** (`brand.color.<tone>-*`, e.g. a dark hero on a light page) is not a mode: it is a section of the page
and stays the same in every mode unless the mode file changes its colors too.

## Code patterns

- Semantic HTML first: `header`, `nav`, `main` (one), `section` with a heading, `footer`, `button` for actions, `a` for navigation.
- Layout with Tailwind utilities written exactly as in the React stack: `grid`, `flex`, `gap-*`, `grid-cols-*`, `p-*`, `md:`, `lg:`. A prototype's `class` attributes should paste into `className` unchanged.
- Mobile first: base classes for 360px, then `md:` and `lg:`.
- Sample data from PRODUCT.md, written in the HTML or in a small inline array rendered with `template` + vanilla JS.
- Prices and numbers with `Intl.NumberFormat` in the PRODUCT.md locale when rendered from JS.
- Transitions: `transition-colors` / `transition-opacity` / `transition-transform` with `motion-reduce:transition-none`, never `transition-all`.

## Forbidden

- Tailwind palette colors (`bg-gray-100`, `text-zinc-500`, `bg-white`, `text-black`…), hex, `rgb()`, `hsl()`, `style=""` with colors or sizes.
- Arbitrary values (`h-[52px]`, `text-[37px]`, `p-[13px]`, `bg-[#…]`) in pages.
- `<style>` blocks or page CSS files that restyle the component classes; `@apply` in pages.
- Other CSS frameworks (Bootstrap, Bulma, DaisyUI), UI kits, icon fonts, icon sets other than the one in the `assets` skill, jQuery, Alpine.
- Logos, fonts or images taken from anywhere other than the `assets` skill.
- `dark:` color utilities, or a mode built by hand: modes come from the tokens (see "Color modes").
- Editing `design/tailwind-theme.js` by hand.

## Verification

```bash
# colors and sizes outside the harness in pages (must return nothing):
grep -rnE "#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(|-(gray|slate|zinc|neutral|stone|red|blue|green|white|black)(-[0-9]+)?\b|-\[[^]]*\]" --include=*.html . | grep -v "^./design/" | grep -vE "(data|aria)-\["
# unstyled buttons and clickable divs (must return nothing):
grep -rn "<button" --include=*.html . | grep -v 'class="'
grep -rnE "<(div|span)[^>]*onclick" --include=*.html .
```

Open the page at 360px, 768px and 1440px, tab through it with the keyboard, then run the `review-page` skill.
