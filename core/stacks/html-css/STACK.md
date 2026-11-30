---
name: stack-html-css
description: How to build pages and components in plain HTML + CSS (no framework, no build step) using the harness tokens and component classes. Always use it when writing or changing UI code in this project.
---

<!-- FILL: from core/blueprints/stack/STACK.template.md. Never names a brand: contract tokens only.
     Meant for fast, faithful prototypes (vibe coding) of a design system whose product code uses another stack. -->

# Stack: plain HTML + CSS

## Project prerequisites

- One `.html` file per page, opened directly in the browser or with any static server. No npm, no bundler, no framework.
- Every page links, in this order, in `<head>`:

```html
<link rel="stylesheet" href="design/tokens.css">
<link rel="stylesheet" href="design/components.css">
<link rel="stylesheet" href="styles/page.css"> <!-- optional: layout of this page only -->
```

- Fonts: if `font.display` or `font.body` names a web font, load it with a Google Fonts `<link>` before the stylesheets. Never embed proprietary font files.
- Icons: inline SVG copied from Lucide (https://lucide.dev), `stroke="currentColor"`, `aria-hidden="true"`. No icon fonts, no other icon set.
- JavaScript: only small inline vanilla scripts for behavior (open a `dialog`, toggle `aria-pressed`, filter local data). No libraries.

## Where the tokens go

`design/tokens.css` and `design/components.css` are **generated** from `design/tokens.json`. Never edit them; never copy values out of them.

| Token | CSS |
|---|---|
| `color.<name>` | `var(--color-<name>)` (e.g. `var(--color-primary)`) |
| `brand.color.<name>` | `var(--color-brand-<name>)` (only if DESIGN.md allows it) |
| `font.display` / `font.body` | `var(--font-display)` / `var(--font-body)` |
| `type.<role>` | class `type-<role>`: family + size + leading + weight + case. **Prefer this one.** |
| `radius.control` / `radius.card` / `radius.base` | `var(--radius-control)` / `var(--radius-card)` / `var(--radius-base)` |
| `space.unit` | `var(--space-N)` = N × unit (N: 1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 14, 16, 20, 24) |
| `layout.max-width` + `layout.gutter` | class `container` (page width and side margin, mobile and desktop) |
| `motion.*` | `var(--duration-fast)`, `var(--duration-base)`, `var(--ease-standard)` |

## Components

Closed list. Templates name components generically (in parentheses); this is how each one is written here. Use the native element **with** the class. Do not invent new component classes for these needs.

| Need | Use | Do not use |
|---|---|---|
| Page shell (header, navigation, sidebar, footer) | The markup from the `skeleton-*` skill, copied as-is | a header, nav or footer drawn in the page |
| Action (Button) | `<button class="btn btn--primary">` (`--secondary`, `--ghost`, `--link`, `--destructive`; sizes `--sm`, `--lg`, `--icon`). A link that looks like a button: `<a class="btn ...">` | `div` with `onclick`, unstyled `<button>` |
| Text field (Input + Label) | `<div class="field"><label for>…</label><input class="input"></div>` (`input--pill` for search) | `<input>` without a label |
| Choice in a long list / sorting (Select, DropdownMenu) | `<select class="select">` inside `.field` | custom dropdown in JS |
| Multiple choice (Checkbox) | `<label class="check"><input type="checkbox"> …</label>` | hand-drawn check icons |
| Single choice in a short list, sizes (ToggleGroup, RadioGroup) | `<button class="chip" aria-pressed>` in a `role="group"` with `aria-label` | loose `div`s |
| Collapsible groups (Accordion) | `<div class="accordion"><details><summary>…</summary><div class="accordion-content">…</div></details></div>` | hand-made toggles |
| Side panel / filters on mobile (Sheet) | `<dialog class="sheet">` opened with `showModal()` | absolutely positioned `div` |
| Modal (Dialog) | `<dialog class="modal">` | — |
| Short badge (Badge) | `<span class="badge">` | `span` with an arbitrary color |
| Image placeholder (AspectRatio) | `<div class="media" role="img" aria-label="…">` (`media--wide`, `media--portrait`) | external images, `padding-top` hack |
| Loading (Skeleton) | `<div class="skeleton" aria-hidden="true">` with the shape of the content | generic spinner |
| Trail (Breadcrumb) | `<nav aria-label="Breadcrumb"><ol class="breadcrumb">` | — |
| Divider (Separator) | `<hr class="separator">` | styled `<hr>` with its own color |
| Page navigation (Pagination) | `<nav aria-label="Pagination"><ol class="pagination">` with `btn` links, or one `btn btn--secondary` "Load more" | — |

Composite pieces (e.g. product card) follow the files in this skill's `references/` folder when the design system or the portal supplies them: same markup, same classes.

## Brand variants

The look of the component classes comes from the tokens, so swapping the design system changes them. If a page needs another look, it is a missing variant: say so, do not override `.btn` in page CSS.

## Code patterns

- Semantic HTML first: `header`, `nav`, `main` (one), `section` with a heading, `footer`, `button` for actions, `a` for navigation.
- `styles/page.css` (or one `<style>` block) only for this page's layout: `display: grid/flex`, `gap`, `grid-template-columns`, media queries at 768px and 1024px. Every value is a `var(--…)`.
- Mobile first: base CSS for 360px, then `@media (min-width: 768px)` and `@media (min-width: 1024px)`.
- Sample data from PRODUCT.md, written in the HTML or in a small inline array rendered with `template` + vanilla JS.
- Prices and numbers with `Intl.NumberFormat` in the PRODUCT.md locale when rendered from JS.

## Forbidden

- Hex, `rgb()`, `hsl()`, named colors and raw px/rem values in page CSS or `style=""` attributes (except `1px` borders).
- CSS frameworks (Tailwind CDN, Bootstrap, Bulma), UI kits, icon fonts, jQuery.
- Redefining `.btn`, `.input`, `.chip` or any generated class in page CSS.
- Editing `design/tokens.css` or `design/components.css` by hand.

## Verification

```bash
# colors and raw sizes outside the harness in pages (must return nothing):
grep -rnE "#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(|[0-9]+(px|rem)" --include=*.html --include=*.css . | grep -v "^./design/" | grep -v ": *1px"
# unstyled buttons and clickable divs (must return nothing):
grep -rn "<button" --include=*.html . | grep -v 'class="'
grep -rnE "<(div|span)[^>]*onclick" --include=*.html .
```

Open the page at 360px, 768px and 1440px, tab through it with the keyboard, then run the `review-page` skill.
