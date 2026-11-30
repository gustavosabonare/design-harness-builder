---
name: skeleton-{{SKELETON_ID}}
description: {{WHEN_TO_USE_THIS_SKELETON_IN_ONE_SENTENCE}}
---

<!-- MODEL: becomes a skeleton skill. A skeleton is the portal shell that frames every page:
     topbar, sidebar, footer and the content slot where page templates render.
     Lives in core/skeletons/<id>/ (generic), design-systems/<ds>/skeletons/<id>/ or
     design-systems/<ds>/portals/<portal>/skeletons/<id>/ (most specific wins).
     Stack code goes in references/<stack>/ next to this file.
     Color, font and shape come from DESIGN.md: here only regions, sizes, behavior and content. -->

# Skeleton: {{SKELETON_NAME}}

## When to use

{{WHEN}} <!-- MODEL: which pages use this shell and which do not (e.g. checkout uses a minimal shell) -->

## Regions

| Region | Content | Height / width | Behavior |
|---|---|---|---|
| {{REGION}} | {{CONTENT}} | {{SIZE}} | {{STICKY_COLLAPSIBLE_ETC}} |
| Content slot | The page (template) | Fills the rest | {{SCROLL_MAX_WIDTH}} |

## Responsive behavior

| Region | Mobile (< 768px) | Tablet | Desktop (≥ 1024px) |
|---|---|---|---|
| {{REGION}} | {{MOBILE}} | {{TABLET}} | {{DESKTOP}} |

## Navigation content

{{NAV_ITEMS}} <!-- MODEL: the real items, in order. Pages never add or rename items. -->

## Contract with the page

- The page renders **only** inside the content slot. It never draws its own header, navigation, sidebar or footer.
- {{SLOT_RULES}} <!-- MODEL: what the page may pass to the shell (title, active nav item, breadcrumb, actions) -->

## Accessibility

- Landmarks: `header`, `nav` (with `aria-label`), `main` (one per page), `footer`.
- "Skip to content" link as the first focusable element, targeting `main`.
- {{EXTRA_A11Y}}

## Done when

- [ ] {{CRITERION_1}}
