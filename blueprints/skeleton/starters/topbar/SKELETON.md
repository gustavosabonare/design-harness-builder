---
name: skeleton-topbar
description: Generic shell with a top bar, a content area and a footer. Use for public sites and portals whose navigation fits in one horizontal bar.
---

<!-- FILL: from blueprints/skeleton/SKELETON.template.md. Generic starter: names no brand. Copy this folder into design-systems/<ds>/skeletons/ or a portal's skeletons/, rename it, replace the [BRACKETED] items with the real ones. -->

# Skeleton: topbar

## When to use

Public sites, stores, marketing and content portals with up to ~7 top-level sections. Not for back-office apps with deep navigation (use `sidebar-topbar`).

## Regions

| Region | Content | Height / width | Behavior |
|---|---|---|---|
| Top bar | Brand, primary navigation, actions (search, account) | 64px (`h-16`) | Sticky at the top, `border-b border-border`, `bg-background` |
| Content slot | The page (template) | Fills the rest | Normal document scroll; the page sets its own width (`max-w-page` + `px-gutter`) |
| Footer | Link columns, legal line | Content height | Static, after the content |

## Responsive behavior

| Region | Mobile (< 768px) | Tablet | Desktop (≥ 1024px) |
|---|---|---|---|
| Top bar | Brand + action icons + menu button that opens the navigation in a `Sheet` | Same as mobile | Navigation as text links inline |
| Footer | Columns stacked | 2 columns | All columns in one row |

## Brand slot

The logo from the `assets` skill (the `mark` variant where space is tight, e.g. a collapsed sidebar), or the brand name as text when the skill lists no logo.

## Navigation content

Defined by the portal's `PRODUCT.md`. Pages never add or rename items.

## Contract with the page

- The page renders **only** inside the content slot. It never draws its own header, navigation or footer.
- The page may pass the active navigation item (`activeHref`).

## Per stack (files in `references/`)

| Stack | Shell | How the page uses it |
|---|---|---|
| `react-shadcn-tailwind` | `app-shell.tsx` → `@/components/layout/app-shell.tsx` | `<AppShell brand={…} nav={…} activeHref="/x">page</AppShell>` |
| `html-tailwind` | `app-shell.html` (same classes as the React shell) | Copy the HTML as the page start, replace the `[BRACKETED]` placeholders, write inside `<main id="content">`, set `aria-current="page"` on the active item |

Every harness also gets `shells/topbar.html`: the `html-tailwind` file built for the brand (brand slot filled, CSS compiled in, logo and fonts embedded). It works by itself, in any stack. Until the `[BRACKETED]` items are replaced, the build warns.

## Accessibility

- Landmarks: `header`, `nav aria-label="Main"`, `main id="content"`, `footer`.
- "Skip to content" link as the first focusable element.
- The mobile menu closes with Esc and returns focus to the menu button (the `Sheet` does it).
- Active item marked with `aria-current="page"`.

## Done when

- [ ] Every page uses the shell from `references/` for its stack.
- [ ] Only one `main` per page, inside the shell.
