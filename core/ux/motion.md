---
title: Motion and animation
description: When to animate, which properties, timing, interruption, reduced motion and autoplay.
read_when: Adding any transition, animation, carousel, auto-playing media or loading animation.
---

# Motion and animation

Durations and easing come from the `motion.*` tokens (craft). This topic is about when and how.

- Animate only to explain: where something came from, what changed, what is loading. Decoration is the exception, used on purpose and rarely.
- Honor `prefers-reduced-motion`: provide a reduced variant (fade or none) for every animation.
- Animate only compositor-friendly properties (`transform`, `opacity`). Never animate `top`, `left`, `width`, `height` or `margin`.
- Never `transition: all` (or `transition-all`): list the properties that change.
- Animations are interruptible and follow input: a second click or a swipe back reverses them, they never block the next action.
- `transform-origin` sits where the motion starts (a menu grows from its trigger). In SVG, animate a `<g>` wrapper with `transform-box: fill-box`.
- Autoplay only for muted, non-essential loops. Anything moving for more than 5 seconds next to other content has pause, stop or hide controls (carousels included).
- Prefer CSS transitions, then the Web Animations API, then a JavaScript library.
