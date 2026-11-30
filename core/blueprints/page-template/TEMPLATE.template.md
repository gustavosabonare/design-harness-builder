---
name: template-{{TEMPLATE_ID}}
description: {{WHEN_TO_USE_THIS_TEMPLATE_IN_ONE_SENTENCE}}
skeleton: {{SKELETON_ID: one of the harness skeletons; omit to use the harness default}}
---

<!-- MODEL: becomes a page template skill. Only describes what is SPECIFIC to this kind
     of page. Color, font and shape come from DESIGN.md; general rules come from craft.
     Never names a brand or stack: uses contract tokens and generic component names. -->

# Template: {{TEMPLATE_NAME}}

## Page goal

{{GOAL}} <!-- MODEL: the user task the page solves and the success metric -->

## Skeleton

Renders inside the `{{SKELETON_ID}}` skeleton, which owns the header, navigation, sidebar and footer. List below only the regions of the content slot.

## Primary action

{{PRIMARY_ACTION}} <!-- MODEL: the ONE action this page exists for (label, target, component variant) and where it sits
     in the first fold. It is always visible and enabled on load at 360px and 1440px; a form in the first fold does not
     replace it unless the form's own submit is that action. Repeat it at most once per band further down. -->

## Structure (top to bottom)

| # | Region | Content | Width (desktop) | Required |
|---|---|---|---|---|
| 1 | {{REGION}} | {{CONTENT}} | {{WIDTH}} | {{yes/no}} |

<!-- MODEL: "Width" says how the region fills the page container at ≥ 1024px: full container, split (e.g. 7/5 text + aside),
     N-column grid, or a narrow reading column WITH what sits beside it. A lone narrow column that leaves the rest
     of a wide band empty is never an answer: pair it with an aside (image, figure, key facts, a link list) or widen it. -->

## Responsive behavior

| Region | Mobile (< 768px) | Tablet | Desktop (≥ 1024px) |
|---|---|---|---|
| {{REGION}} | {{MOBILE}} | {{TABLET}} | {{DESKTOP}} |

## Required states

- Loading: {{LOADING}}
- Empty: {{EMPTY}}
- Error: {{ERROR}}

## Components used

{{GENERIC_COMPONENT_LIST}} <!-- MODEL: generic names (Button, Sheet, Select...). The stack skill says which implementation. -->

## Allowed deviations

{{DEVIATIONS}} <!-- MODEL: what this template may do that craft normally avoids, and why -->

## Done when

- [ ] The primary action is visible and enabled in the first fold at 360px and 1440px.
- [ ] At 1440px no band leaves more than a third of its width empty.
- [ ] {{CRITERION_1}}
- [ ] {{CRITERION_2}}
