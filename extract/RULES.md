# Extraction rules

Every rule the scripts apply, in plain words. If you change a rule, change it here and in the script in the same
commit, then run `node extract/selftest.mjs` and compare against a known design system
(`node extract/check.mjs <ds> --compare=<ds>`).

No rule may name a brand, a color value or a font of a specific site. The self-test runs three deliberately
different fixtures (`extract/test/sites/`): **dark-finance** (dark institutional with light bands), **light-store**
(light catalog with a dark promo band and an inverted button) and **news** (dense, serif headlines, square corners,
no card surfaces, outline secondary, underlined field). A rule change must keep all three green and must not lower the real-site checks
you keep locally (`check.mjs <ds> --compare=<ds>`); a new site archetype
that breaks a rule gets its own fixture first.

Colors are compared in OKLab: "close" means deltaE ≤ 1.5 (×100 scale) unless a rule says otherwise. Alpha colors
keep their alpha (`#RRGGBBAA`); contrast is computed after painting them on their background.
Contrast fixes change only the OKLab lightness (hue and chroma kept; chroma reduced only to stay in sRGB), so an adjusted red stays red.

## capture.js (step 2)

| What | Rule |
|---|---|
| Colors | Any CSS color (rgb, hsl, oklch, color()) is painted on a 1×1 canvas and read back as hex. |
| Background of an element | The first ancestor whose background is opaque or at least ~70% alpha; else the html background; else white. |
| Text | Elements that own a text node of 2+ characters, grouped by tag, heading level (closest `h1`–`h6` or `role=heading`), size, weight, line height, tracking, case, font, color and background. `chars` sums the text length. |
| Buttons | `button`, `[role=button]`, submit inputs, and links that are padded (≥ 8px sides, 24–80px tall) and have a fill, a border or a `btn/button/cta` class. Grouped by fill, text, border, radius, height, size, weight and case. |
| Fields | Text-like `input`, `select`, `textarea`. If the field has no border, the closest ancestor (2 levels) with a border is used (`onWrapper: true`). |
| Surfaces | Non-button elements with a background and ≥ 2000 px² area, grouped by fill, radius, shadow and width bucket. |
| Containers | Elements ≥ 600px (or 80% of the viewport) wide with a `max-width` and symmetric margins. |
| Header / footer | The first `header`/`[role=banner]` and the last `footer`/`[role=contentinfo]`. A zero-height or transparent landmark is described by its widest painted descendant (fixed bars). Items are the visible link/button texts. |
| Bands | Children of `main` (unwrapping single-child wrappers) taller than 120px. A transparent band takes the fill of the descendant that paints ≥ 40% of it. |
| CSS variables | Custom properties computed on `:root` plus those declared in readable stylesheets (any selector), with `var()` resolved. Only color variables whose value is seen on an element, or whose name says a role or status, are kept. |

## analyze.mjs (step 3)

| Fact | Rule |
|---|---|
| Wide / narrow | The largest viewport is "wide" (tokens come from it); the smallest is "narrow" (mobile gutter, mobile header). |
| Text weight | A text style weighs `min(chars, 400)`, so one long legal block cannot outvote many short texts. |
| Text over media | Text whose color is under 1.5:1 on its measured background (white text on a photo) is ignored: its real background is unknown. |
| Several pages | The same text style on several pages (menus, tickers, footers) counts once, at its largest count and length. |
| Page background | Body background; if transparent, the background of the `<main>` bands weighted by height (header and footer never count); else the opaque full-width (≥ 90%) surface with the largest area that is not the header/footer fill; else the background behind most text. |
| Theme | Dark when the page background luminance < 0.18. |
| Other-tone share | Share of band height whose tone differs from the theme. ≥ 15% proposes `brand.color.<tone>-*` tokens. |
| Foreground (per background) | Most used heading or ≥ 600-weight text color on that background. |
| Muted foreground | Most used non-heading text ≥ 14px on that background, neutral (colorfulness < 0.25) and clearly apart from the foreground (deltaE > 10). |
| Card | Opaque (alpha ≥ 0.9; glass panels are band decoration) surface ≤ 60% of the viewport wide, seen 2+ times, differing from the page background (or with a shadow); ranked by count × √(area per item); same tone as the theme first. |
| Button kind | filled (opaque fill different from its surroundings), tinted (fill < 50% alpha), outline (border, no fill), text. |
| Button rank | `(count + 3 if above the fold) × (1 + 2 × colorfulness)` for filled buttons, × 0.5 for the others. Roles are chosen among buttons that sit on the page's own tone: primary = rank 1 filled; secondary = next filled with a different fill, else the first outline. A filled button that sits on a band of the other tone (e.g. a white button on a dark promo band) is that tone's primary (`otherTonePrimary`). |
| Field | Most used border (top or bottom), style (box, underline, filled), radius, height. |
| Divider | Most used 1–2px border that is not a field or button border, drawn on the page's own tone first (footer lines on a dark band do not count). |
| Fonts | Body = most used family in non-heading 13–20px text; display = most used family in headings or ≥ 24px text. License status: system font, open (a known open-source family such as Inter or Source Serif, or served by a public font CDN), licensed service (Typekit, fonts.com), or unknown. |
| Type scale | Sizes rounded to px with weight, line height, tracking, case of the heaviest style at that size; `staticCount` = elements at that size that are not links, buttons or labels; `headingTags` = most used size per heading level. |
| Spacing | Share of paddings/margins/gaps divisible by 2, 4 and 8. |
| Layout | max-width = most frequent container max-width ≥ 900px; gutter = most frequent container side padding (narrow first). |
| Status colors | By CSS variable name (`error|danger|...`, `success|positive`, `warn|attention`, `info|notice`), preferring names with `text/fg/foreground` over `bg/border/surface`; also by hue among colorful palette entries, excluding the primary. |
| Unexplained colors | Palette entries not within deltaE 2 of any mapped role: brand-only candidates. |

## map.mjs (step 4)

| Token | Rule | Origin |
|---|---|---|
| `color.background` / `foreground` | Page background / its foreground | observed |
| `color.card` / `card-foreground` | Card surface / its foreground (else foreground) | observed |
| `color.popover*` | = card (menus are not opened during capture) | derived |
| `color.primary*` | Primary button fill / text | observed |
| `color.secondary*` | Secondary filled button; else background + 8% foreground | observed / derived |
| `color.muted` | Neutral secondary button fill or repeated surface of the same tone; else card; if the card equals the background, background + 8% (dark) / 4% (light) foreground | observed / derived |
| `color.muted-foreground` | Muted foreground of the page (else of the card); else foreground 30% into background | observed / derived |
| `color.accent*` | Background + 12% (dark) or 6% (light) foreground; hover is not captured | derived |
| `color.destructive` | Status by variable name; else a decision (red seen on the site, or a default) | observed / decision |
| `color.border` / `input` / `ring` | Divider / field border (else border) / primary | observed / derived |
| `color.success|warning|info` | By variable name; by hue only through a decision (default: leave out) | observed / decision |
| `brand.color.header|footer` | Header bar / footer fill when it differs from the background | observed |
| `brand.color.<tone>-*` | Background, foreground, card, muted foreground of the other-tone bands (decision, default yes) | observed |
| `brand.color.<tone>-accent / -border / -input` | Same rules as the main theme on the other-tone background: accent +12% (dark) / 6% (light) foreground, border +15% / 20%, input = border raised to 3:1 | derived |
| `brand.color.<tone>-primary*` | Filled button seen on the other-tone bands, when it differs from the primary | observed |
| `brand.color.<tone>-<status>` | Only when the status color is below 4.5:1 on the other-tone background: same hue at 4.5:1 | derived |
| `font.*` | Site font when system or open; otherwise a blocking decision (keep or substitute). Generic fallback by family name: `serif` for serif families (Georgia, Times, Garamond...), `monospace` for mono, else `sans-serif` | observed / decision |
| `type.display-xl` | h1 size only when the h1 is larger than the h2; otherwise a decision (default display × 1.5, rounded to 4px) | observed / assumption |
| `type.display` | h2 size (or the h1/h2 shared size); else next size below display-xl | observed |
| `type.heading` / `subheading` | h3 size below display, else next size; next size below heading | observed |
| `type.body` | 13–20px size with the most running text; weight, line height and tracking from the paragraphs (`p`, `li`, `blockquote`, `dd`) at that size when there are any | observed |
| `type.caption` | Size below body used by the most elements that are not links, buttons or labels (navigation must not set the caption) | observed |
| type line height / tracking / weight / case | From the heaviest style at that size: line height ÷ size, letter-spacing ÷ size (em) | observed |
| `radius.control` | Primary button radius; pill (`9999px`) when radius ≥ half its height | observed |
| `radius.card` / `base` | Card radius / field radius (else most used small radius). No card seen: card = base, so a square site keeps square cards | observed / derived |
| `space.unit` | 4px when ≥ 60% of spacings are multiples of 4 (else 2px) | observed |
| `layout.*` | max-width and gutter from analysis | observed |
| `shadow.sm|md` | Smallest / largest common non-inset box-shadow | observed |
| `motion.*` | Shortest and second common transition durations; most used easing as a cubic-bezier (keywords converted) | observed / assumption |
| Contrast | Pairs below 4.5:1 become a decision whose default lightens/darkens the foreground (same hue) to 4.5:1 | adjusted |

Confidence: **high** = measured on several elements or a repeated pattern; **medium** = measured once or the role is
inferred; **low** = derived or default.
