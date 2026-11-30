---
name: skeleton-sidebar-topbar
description: Generic logged-in app shell with a collapsible sidebar, a slim top bar and a content area. Use for dashboards, back offices and portals with deep navigation.
---

<!-- FILL: from blueprints/skeleton/SKELETON.template.md. Generic starter: names no brand. Copy this folder into design-systems/<ds>/skeletons/ or a portal's skeletons/, rename it, replace the [BRACKETED] items with the real ones. -->

# Skeleton: sidebar + topbar

## When to use

Logged-in portals, dashboards and back offices with more than ~7 sections or nested navigation. No footer: legal links live in the account menu or the sidebar bottom.

## Regions

| Region | Content | Height / width | Behavior |
|---|---|---|---|
| Sidebar | Brand at the top, grouped navigation, account/settings at the bottom | 256px open, 48px collapsed (icons only) | Fixed; collapsible with a button and `Ctrl/Cmd + B` |
| Top bar | Sidebar toggle, breadcrumb, page actions on the right (search, notifications, account) | 56px (`h-14`) | Sticky at the top of the content column, `border-b border-border` |
| Content slot | The page (template) | Fills the rest | Scrolls inside the content column; `p-6` padding, the page decides its width |

## Responsive behavior

| Region | Mobile (< 768px) | Tablet | Desktop (≥ 1024px) |
|---|---|---|---|
| Sidebar | Hidden; opens as an off-canvas `Sheet` from the toggle | Collapsed (icons) by default | Open by default, remembers the last state |
| Top bar | Toggle + page title; actions collapse into a menu | Toggle + breadcrumb | Toggle + breadcrumb + actions |

## Brand slot

The logo from the `assets` skill (the `mark` variant where space is tight, e.g. a collapsed sidebar), or the brand name as text when the skill lists no logo.

## Navigation content

Defined by the portal's `PRODUCT.md`: groups with a label and items with an icon (`lucide-react`). Pages never add or rename items.

## Contract with the page

- The page renders **only** inside the content slot. It never draws its own sidebar, top bar or footer.
- The page passes its breadcrumb trail and the active navigation item; page-level actions go in `actions`.

## Per stack (files in `references/`)

| Stack | Shell | How the page uses it |
|---|---|---|
| `react-shadcn-tailwind` | `app-shell.tsx` → `@/components/layout/app-shell.tsx` | `<AppShell brand={…} nav={…} activeHref="/x" breadcrumb={…} actions={…}>page</AppShell>` |
| `html-tailwind` | `app-shell.html` (same classes as the React shell) | Copy the HTML as the page start, replace the `[BRACKETED]` placeholders, write inside `<main id="content">`, set `aria-current="page"`, fill the breadcrumb and actions. The script handles collapse, `Ctrl/Cmd + B` and the mobile panel |

Every harness also gets `shells/sidebar-topbar.html`: the `html-tailwind` file built for the brand (brand slot filled, CSS compiled in, logo and fonts embedded). It works by itself, in any stack. Until the `[BRACKETED]` items are replaced, the build warns.

## Accessibility

- Landmarks: `nav aria-label="Main"` (sidebar), `header` (top bar), `main id="content"`.
- "Skip to content" link as the first focusable element.
- Collapsed items keep an accessible name (tooltip + `aria-label`).
- Active item marked with `aria-current="page"`.

## Done when

- [ ] Every page uses the shell from `references/` for its stack.
- [ ] Works collapsed, open and on mobile.
