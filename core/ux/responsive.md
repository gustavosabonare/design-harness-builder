---
title: Responsive and touch
description: Mobile-first layout, touch targets, what changes between breakpoints and performance perception.
read_when: Always, before delivering any page or component.
---

# Responsive and touch

- Design the smallest screen first (360px), then add columns. Content order on mobile is the priority order.
- The same tasks are possible on every size. Hide decoration on small screens, never functions.
- Touch targets ≥ 44×44 px with ≥ 8px between them; primary actions within thumb reach on mobile (full-width or bottom of the section).
- No hover-only information or actions: everything reachable by tap and keyboard.
- Inputs use at least 16px text on mobile (smaller makes iOS zoom in). Never disable browser zoom.
- Respect safe areas on phones with notches and home bars (`env(safe-area-inset-*)`) for fixed headers, footers and bottom actions.
- Check ultra-wide too (simulate at 50% zoom): content keeps its max width and nothing stretches.
- Text never shrinks below the body size to fit; wrap, stack or scroll inside a component instead.
- Horizontal scroll only inside components made for it (carousels, tab lists, tables), with a visible hint that more exists.
- Wide screens: limit reading lines to ~75 characters and fill the rest with related content (see the template's Width column), not empty space.
- Perceived speed: reserve space for images and async content (no layout shift), load above-the-fold content first, keep interactions under 100 ms to respond.
