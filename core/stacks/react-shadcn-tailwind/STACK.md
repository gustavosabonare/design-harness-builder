---
name: stack-react-shadcn-tailwind
description: How to implement pages and components in React with shadcn/ui and Tailwind CSS v4 using the harness tokens. Always use it when writing or changing UI code in this project.
---

<!-- FILL: from core/blueprints/stack/STACK.template.md. Never names a brand: contract tokens only. -->

# Stack: React + shadcn/ui + Tailwind CSS v4

## Project prerequisites

- React 19 (Vite or Next.js App Router), TypeScript.
- Tailwind CSS v4 and shadcn/ui initialized (`npx shadcn@latest init`).
- Logo, fonts and icons: exactly as the `assets` skill says. Icons default to `lucide-react` (the shadcn default); when the `assets` skill names another library or the brand's own set, use that one only.
- Fonts: put the `<head>` tags from the `assets` skill in `index.html` (or the framework equivalent, keeping the same family names); if it lists `design/fonts.css`, import it in `globals.css`.

## Where the tokens go

`design/tokens.css` is **generated** from `design/tokens.json`. It defines the shadcn variables, the Tailwind `@theme` and typography utilities.

In the app's `globals.css`:

```css
@import "tailwindcss";
@import "tw-animate-css";
@import "../design/tokens.css"; /* adjust the relative path */
```

Then **delete** the `:root { ... }`, `.dark { ... }`, `@theme inline { ... }` and `@layer base { ... }` blocks that `shadcn init` created: they use the same names and would override the brand.

| Token | Class |
|---|---|
| `color.<name>` | `bg-<name>`, `text-<name>`, `border-<name>` (e.g. `bg-primary text-primary-foreground`) |
| `brand.color.<name>` | `bg-brand-<name>` (only if DESIGN.md allows it) |
| `font.display` / `font.body` | `font-display` / `font-body` |
| `type.<role>` | `type-<role>`: family + size + leading + weight + case. **Prefer this one.** |
| | `text-<role>`: size/leading/weight only, when the family is already right |
| `radius.control` / `radius.card` / `radius.base` | `rounded-control` / `rounded-card` / `rounded-base` |
| `space.unit` | Regular Tailwind scale (`p-4` = 4 × unit) |
| `layout.max-width` | `max-w-page` |
| `layout.gutter` | `px-gutter` (desktop); on mobile use `px-6` |
| `motion.ease-standard` | `ease-standard` |
| `motion.duration-fast` / `-base` | `duration-(--duration-fast)` / `duration-(--duration-base)` |

## Components

Closed list. Install with `npx shadcn@latest add <name>` and **import from `@/components/ui/`**. Do not recreate.

| Need | Use | Do not use |
|---|---|---|
| Page shell (header, navigation, sidebar, footer) | The component from the `skeleton-*` skill, in `@/components/layout/` | a header, nav or footer drawn in the page |
| Logged-in side navigation | `Sidebar` (only inside the skeleton component) | hand-made fixed `aside` |
| Action | `Button` (variants `default`, `secondary`, `ghost`, `link`) | raw `<button>`, clickable `div` |
| Text field | `Input` + `Label` | `<input>` without a label |
| Single choice in a short list | `RadioGroup` or `ToggleGroup` (sizes) | loose buttons with manual state |
| Choice in a long list / sorting | `Select` or `DropdownMenu` | styled native `<select>` |
| Multiple choice | `Checkbox` | hand-drawn check icons |
| Collapsible groups (filters) | `Accordion` | hand-styled `details` |
| Side panel / filters on mobile | `Sheet` | hand-made modal |
| Modal | `Dialog` | — |
| Short badge | `Badge` | `span` with arbitrary color |
| Image aspect ratio | `AspectRatio` | `padding-top` hack |
| Loading | `Skeleton` | generic spinner |
| Quick notices | `Sonner` (toast) | `alert()` |
| Page navigation | `Pagination` | — |
| Trail | `Breadcrumb` | — |
| Divider | `Separator` | styled `<hr>` |

The skeleton component (from the `skeleton-*` skill `references/`) is copied once into `@/components/layout/` and wraps every page.

Product-level composite components (e.g. `ProductCard`, `FilterPanel`) live in `@/components/` and are built **only** from the components above + tokens. When this skill has a `references/` folder (supplied by the design system or the portal), those files are the pattern to follow.

## Brand variants

When installing `Button`, adjust the `cva` in `components/ui/button.tsx` once, using tokens only (see `references/button.tsx` when the design system supplies one). Pages never override button styles with `className`; if another look is needed, add a variant to the `cva`.

Arbitrary values (`h-[52px]`) are only accepted inside `components/ui/`, never in pages.

## Code patterns

- TypeScript components with typed props; `cn()` from `@/lib/utils` to merge classes.
- Prices and numbers with `Intl.NumberFormat` in the PRODUCT.md locale (e.g. `new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })`).
- Images without a real source: `<AspectRatio>` with a `bg-muted` `div` and `role="img"` + `aria-label`.
- Mobile first: base classes for 360px, then `md:` and `lg:`.
- Sample data in a `data/*.ts` file, taken from PRODUCT.md.

## Interaction and performance in React

Implementation of the `ux` skill's `interaction`, `motion` and `performance` topics in this stack:

- Forms: prefer uncontrolled inputs (`defaultValue`, read on submit, or react-hook-form); an input with `value` always has `onChange`. Never lose focus or the typed value on re-render.
- Dates, times and relative times that depend on the user's clock or locale render on the client only or are guarded against hydration mismatch (`suppressHydrationWarning` on that element, or a mounted check).
- Navigation uses `<a>` (or the router's `Link`), never `onClick` with `navigate()` on a `div` or `button`.
- Animations: Tailwind `transition-[transform,opacity]` / `transition-opacity` / `transition-transform`, never `transition-all`; add `motion-reduce:transition-none` (or `motion-reduce:animate-none`).
- Long lists: virtualize over ~50 rows (e.g. `@tanstack/react-virtual` if the project has it) or paginate; keep re-renders low (stable keys, no new objects in props every render).
- Images: always `width`/`height` (or `aspect-ratio` class) and `loading="lazy"` below the fold.

## Forbidden

- Tailwind palette colors (`bg-gray-100`, `text-zinc-500`…), hex, `rgb()`, `style={{ color: ... }}`.
- Other UI libraries (MUI, Chakra, Ant, DaisyUI) or icon libraries other than the one in the `assets` skill.
- Logos, fonts or images taken from anywhere other than the `assets` skill.
- `dark:` and dark mode, unless explicitly requested.
- Editing `design/tokens.css` by hand.

## Verification

```bash
npx tsc --noEmit
npm run lint
# colors and sizes outside the harness in pages (must return nothing):
grep -rnE "#[0-9a-fA-F]{3,8}\b|rgb\(|-(gray|slate|zinc|neutral|stone|red|blue|green)-[0-9]|text-\[|p-\[|m-\[|gap-\[|rounded-\[" src --include=*.tsx | grep -v "components/ui/"
```

Then run the `review-page` skill.
