---
name: button
description: Actions (submit, open, start a flow) and button-looking links. Read it before placing any call to action.
reference: button
---

<!-- Core baseline: brand-agnostic. A design system adds its look and limits in its own components/button/. -->

# Component: Button

## Use it for

Triggering an action, or a link that must look like an action (the main call to action).

**Do not use it for:** navigation inside running text (use a text link), toggles and filters (use the stack's toggle/chip), menus (use the dropdown).

## Anatomy

Label, optional leading or trailing icon. Icon-only buttons always have an accessible name.

## Variants

| Variant | When | Limit |
|---|---|---|
| Primary | The single most important action of a view or band | One per view or band |
| Secondary | An alternative next to the primary | Always beside or after a primary |
| Ghost / link | Low-emphasis actions, "see more" | Any |
| Destructive | Deleting or cancelling something the user owns | Never the default focus |

## States

| State | Looks | Behaves |
|---|---|---|
| Default, hover, focus | From the tokens; focus shows the `ring` | — |
| Disabled | Clearly inactive | Only when the action is truly impossible right now (sold out, no permission). Say why next to it |
| Loading | Label kept, spinner or "Sending…" text | Not clickable twice |

## Rules that are easy to miss

- **Every first fold has one visible, enabled primary action.** If the page's goal is a form, the fold still shows a primary button (the form's submit or a CTA that scrolls to it).
- **Never ship the only primary action disabled.** Do not disable a submit "until the form is valid": keep it enabled and validate on submit (see `form`). A gray primary button reads as broken.
- Primary and secondary side by side: primary first (left, or top on mobile).

## Content

Verb first, 1 to 3 words, sentence case ("Open account", "Compare plans"). Never "Click here", a bare "Submit" when a specific verb exists, or emoji.

## Accessibility

Real `button` for actions, `a` for navigation. Icon-only: `aria-label`. Touch target ≥ 44×44 px. Visible focus.

## Do / Don't

- Do: keep one primary per band; make its label say what happens next.
- Don't: two primaries competing, a primary used for decoration, or a disabled primary without a reason on screen.
