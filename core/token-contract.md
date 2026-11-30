# Token contract

Every brand uses **the same names**. That is what lets a harness swap brands without rewriting the stack, templates or craft rules.

Format: [W3C Design Tokens (DTCG)](https://www.designtokens.org/), file `tokens.json`. Each token has `$value` and `$type`; `$description` is recommended.

Color names deliberately follow the shadcn/ui convention, because it is already semantic (role, not color) and most AIs know it.

## Layer A: required

Every brand must have these. The build script fails if any is missing (exact list in `token-contract.json`).

| Group | Tokens | Use |
|---|---|---|
| `color` | `background`, `foreground` | Page background and main text |
| | `card`, `card-foreground` | Raised surfaces |
| | `popover`, `popover-foreground` | Menus, dropdowns, tooltips |
| | `primary`, `primary-foreground` | Main action (CTA) |
| | `secondary`, `secondary-foreground` | Secondary action |
| | `muted`, `muted-foreground` | Quiet backgrounds, supporting text |
| | `accent`, `accent-foreground` | Hover/selection in lists and menus |
| | `destructive` | Error, destructive action |
| | `border`, `input`, `ring` | Borders, fields, focus |
| `font` | `display`, `body` | Impact headlines and running text |
| `radius` | `base`, `control`, `card` | Default radius, buttons/fields radius, cards radius |
| `type` | `display-xl`, `display`, `heading`, `subheading`, `body`, `caption` | Type scale; each with `size`, `line-height`, `tracking`, `weight` |
| `space` | `unit` | Base spacing unit (usually 4px) |
| `motion` | `duration-fast`, `duration-base`, `ease-standard` | Transitions |

## Layer B: optional slots with fixed names

A brand may not have them, but **if it does, it uses this name**. Templates may depend on them with a fallback.

| Token | Use |
|---|---|
| `color.success`, `color.warning`, `color.info` | States |
| `color.sale` | Sale price, discount |
| `color.highlight` | Campaign badge/highlight |
| `color.overlay` | Scrim over images for legible text |
| `font.mono` | Code, tabular numbers |
| `type.<role>.case` | `uppercase` or `none` |
| `type.<role>.font` | `display` or `body` (default: `display` for `display-*` roles) |
| `shadow.sm`, `shadow.md` | Elevation |
| `layout.max-width`, `layout.gutter` | Max content width and side margin |

## Layer C: brand-only

Anything only that brand has goes under `brand.*` (e.g. `brand.color.volt`). Templates and craft **never** reference `brand.*`; only that brand's own DESIGN.md may.

## How each token becomes code

The stack decides. In the React + shadcn + Tailwind v4 stack:

| Token | Generated CSS | Tailwind class |
|---|---|---|
| `color.primary` | `--primary` + `--color-primary` | `bg-primary`, `text-primary` |
| `font.display` | `--font-display` | `font-display` |
| `radius.control` | `--radius-control` | `rounded-control` |
| `type.display.size` etc. | `--text-display`, `--text-display--line-height`… | `text-display`, `type-display` |
| `brand.color.volt` | `--brand-volt` + `--color-brand-volt` | `bg-brand-volt` |
