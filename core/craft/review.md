---
name: review-page
description: Reviews a generated page or component against the brand, craft and accessibility rules before delivering. Always use it when finishing a page and when asked for a UI review.
---

<!-- MODEL: FINAL, universal content. Becomes the `review-page` skill in the built harness. -->

# Review page

Run this check **before saying you are done**. Fix whatever fails; do not list the problem and deliver anyway.

## 1. Automatic code search

Search for and fix:

- [ ] Colors outside the tokens: hex (`#`), `rgb(`, `hsl(`, Tailwind palette classes (`-gray-`, `-blue-`, `-slate-`, `-zinc-`…).
- [ ] Arbitrary sizes: `text-[`, `p-[`, `m-[`, `gap-[`, `rounded-[`, `w-[` (except image aspect ratios and layout widths defined in the template).
- [ ] Recreated components: raw `<button`, raw `<input`, `div` with `onClick` instead of a button.
- [ ] Filler text: `Lorem`, `Product 1`, `John Doe`, `Acme`, `example.com`.
- [ ] Emoji in headlines, buttons or menus.
- [ ] UX code rules: `transition-all`, animated `width`/`height`/`top`/`left`, `...` instead of `…` in text, `onClick` that navigates, inputs without `autoComplete`, animations without a `motion-reduce:` variant, blocked paste or zoom.

## 2. Brand (DESIGN.md)

- [ ] Does the screen convey the Overview's "direction sentence"?
- [ ] Color ratio respected; main CTA uses `primary`.
- [ ] Impact headlines use `font.display` and the case defined by the brand.
- [ ] Every "Don't" item is absent.

## 3. Craft

- [ ] No rule in `design/craft/anti-ai-slop.md` is broken.
- [ ] The structure follows the chosen page template, not a generic layout.
- [ ] If the harness has a skeleton: the page is wrapped in its shell component and draws no header, navigation, sidebar or footer of its own.

## 4. Components

- [ ] Every component used follows its guideline in the `components` skill (variant, states, content).
- [ ] The first fold has one visible, enabled primary action.
- [ ] No submit button is disabled to block an invalid form; the form validates on submit and shows errors in text.
- [ ] Each card has one link target; cards in one grid share the same anatomy.

## 5. UX (skill `ux`)

- [ ] The screen's main task is clear in the first fold; one primary action per region (`hierarchy`).
- [ ] Loading, empty and error states exist for everything that loads or saves data (`states`).
- [ ] Forms: visible labels, locale masks, errors in text next to the field, submit always enabled (`forms`).
- [ ] Irreversible actions show the consequence and confirm with a verb label; reversible ones offer undo (`actions`).
- [ ] Numbers have unit, period and locale format; claims about returns or prices carry their condition next to them (`data`).
- [ ] Custom controls work with the keyboard, focus is visible and restored; gestures have a tap alternative (`interaction`). Motion explains, uses transform/opacity and has a reduced variant (`motion`).
- [ ] Every other topic whose "Read when" matched this work was read and is met.

## 6. Accessibility

- [ ] Items in `design/craft/accessibility.md` are met (contrast, focus, semantics, labels, touch targets).

## 7. Responsive

- [ ] Works at 360px, 768px and 1440px without horizontal scrolling.

## Result

Reply with what was fixed and what was left out (with the reason). If nothing failed, say so in one line.
