---
title: Performance perception
description: Response time budgets, images, fonts, long lists and layout stability as the user feels them.
read_when: Building lists, feeds, tables, image-heavy sections, or anything that calls a server.
---

# Performance perception

Stack-specific techniques (rendering, hydration, input handling) are in the stack skill; these are the targets.

- Budgets: the interface responds to input in under 100 ms; saves and other mutations finish in under 500 ms or show progress (see `states`).
- No layout shift: images and media have explicit width and height (or aspect ratio); async content reserves its space.
- Images above the fold load first (preload the hero image); the rest are lazy-loaded.
- Fonts: preload the critical ones with `font-display: swap`; subset when possible.
- Lists over ~50 items are virtualized or paginated; very long pages use `content-visibility: auto` on offscreen sections.
- Third-party origins the page needs early (font or image CDNs) get `preconnect`.
- Animated content uses muted looping video instead of GIF, with a still image for reduced motion.
- Check on a slow phone profile (CPU and network throttled) and in Safari, not only on a fast desktop.
