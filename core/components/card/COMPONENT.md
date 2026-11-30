---
name: card
description: Clickable summary blocks in grids or lists (products, articles, features). Read it before building any card or card grid.
---

<!-- Core baseline: brand-agnostic. Specific cards (product, article, feature) extend it with `extends: card`. -->

# Component: Card

## Use it for

A summary of one item that leads to more (a product, an article, a plan), shown with siblings in a grid or list.

**Do not use it for:** wrapping a whole section, a single isolated message (use a callout), or nesting cards inside cards.

## Anatomy

Media (optional) → eyebrow/label (optional) → title → supporting text → action or metadata.

## Rules

- **One link per card.** Make the whole card the link, or only the title; never a button inside a link or several competing links.
- Same anatomy for every card in a grid; heights align (push the action to the bottom).
- Media uses the design system's image placeholder at a fixed aspect ratio; never external images.
- Titles are headings at the right level for the page outline.

## States

Hover and focus on the whole card when it is a link (focus ring visible). Loading: skeleton with the same shape. Empty grid: one sentence and a way out.

## Content

Title up to 2 lines, text up to 3 lines; the action label says what opens ("Compare plans", not "Learn more" on every card).

## Do / Don't

- Do: let the grid breathe with the template's gaps; keep one card style per grid.
- Don't: cards inside cards, shadows and borders on top of a background change, uneven card heights.
