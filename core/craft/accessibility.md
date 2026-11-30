# Craft: minimum accessibility

<!-- MODEL: FINAL, universal content. -->

Minimum for any delivered page (target WCAG 2.2 AA).

- **Contrast:** normal text ≥ 4.5:1, large text and informative icons ≥ 3:1. The contract's `X` / `X-foreground` pairs must already pass; do not invent new pairs.
- **Visible focus:** every interactive element shows `ring` on keyboard focus. Never `outline: none` without a replacement.
- **Semantics:** one `h1` per page, heading levels without skipping; `button` for actions, `a` for navigation; lists as `ul/ol`.
- **Images:** descriptive `alt` on content images, `alt=""` on decorative ones.
- **Forms:** every field with an associated `label`; errors in text, not only in color.
- **Touch targets:** ≥ 44×44 px on mobile.
- **Keyboard:** everything that opens (menu, drawer, modal) closes with Esc and returns focus.
- **Language:** correct `lang` on the document.
- **Motion:** respect `prefers-reduced-motion`.
