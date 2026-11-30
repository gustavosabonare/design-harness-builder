---
title: Interaction, keyboard and touch
description: Keyboard support, focus management, hit areas, touch and gestures, autofocus and affordances.
read_when: Building anything clickable, focusable, draggable or swipeable, or any new custom control.
---

# Interaction, keyboard and touch

## Keyboard and focus

- Everything works with the keyboard, following the WAI-ARIA Authoring Practices pattern for that control (menu, tabs, combobox, dialog, listbox). Prefer the stack's accessible primitives over building one.
- Focus is always visible (`:focus-visible` ring, `:focus-within` for groups) and never hidden under sticky or fixed UI.
- Manage focus on purpose: move it into what opens, trap it in modals, restore it to the trigger on close, move it to the first error on submit.
- Autofocus only on desktop when the screen has one main input (search, login); rarely on mobile, where it opens the keyboard.

## Hit areas and affordance

- Hit areas at least 24×24 px on desktop and 44×44 px on touch; when the visual is smaller (icon, link), extend the hit area with padding or a pseudo-element.
- If it looks clickable, it is clickable; if it is clickable, it looks so (cursor, hover, pressed state).
- Controls set `touch-action: manipulation` so double-tap zoom does not delay taps.
- Native semantics first: `button`, `a`, `label`, `input`, `table` before ARIA roles on `div`s.

## Gestures

- Every drag, swipe, pinch or long-press has a tap or keyboard alternative (buttons, a menu item), unless the gesture is the task itself (drawing).
- While dragging: disable text selection and mark the dragged element `inert`; show where it will drop.
- Avoid precise, time-sensitive interactions (tiny targets, hover menus that close when the pointer leaves for a moment).
