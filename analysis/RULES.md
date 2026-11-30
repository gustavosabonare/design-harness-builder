# Analysis rules

Every rule the scripts apply, in plain words. If you change a rule, change it here and in the script in the same
commit, then run `node analysis/scripts/selftest.mjs` and compare against a known design system
(`node analysis/scripts/check.mjs <ds> --compare=<ds>`).

No rule may name a brand, a color value or a font of a specific site. The self-test runs three deliberately
different fixtures (`analysis/test/sites/`): **dark-finance** (dark institutional with light bands), **light-store**
(light catalog with a dark promo band and an inverted button) and **news** (dense, serif headlines, square corners,
no card surfaces, outline secondary, underlined field). A rule change must keep all three green and must not lower the real-site checks
you keep locally (`check.mjs <ds> --compare=<ds>`); a new site archetype
that breaks a rule gets its own fixture first.

Colors are compared in OKLab: "close" means deltaE ≤ 1.5 (×100 scale) unless a rule says otherwise. Alpha colors
keep their alpha (`#RRGGBBAA`); contrast is computed after painting them on their background.
Contrast fixes change only the OKLab lightness (hue and chroma kept; chroma reduced only to stay in sRGB), so an adjusted red stays red.

## discover.mjs (step 2)

| What | Rule |
|---|---|
| Pages | Every intake page is fetched as HTML (no browser, no JavaScript): links, stylesheets, inline `<style>`, meta tags. |
| Stylesheets | The first 12 linked stylesheets, up to 3 MB each. |
| CSS variable prefixes | First one or two name segments shared by 8+ variables. A prefix that is not a generic role word (`color`, `space`, `font`...) is likely the brand's own token layer. |
| Framework | A framework is listed when its variable prefix or class pattern appears in the CSS or markup (table in `discover.mjs`). Names frameworks and services only, never a brand. |
| Reference links | A link whose text or address matches design system, styleguide, Storybook, Figma, brand guide, press kit, logo, GitHub, GitLab or npm. |
| Probes | Fixed paths on the site's origin and fixed subdomains of its domain; a probe that lands on the home page (same URL or same title) is dropped. |
| npm | Three registry searches with the brand slug; a package counts only when its name or scope contains the slug, and is listed as a reference when it looks like tokens, themes or components. |
| Trust | **A**: Storybook or code on the brand's own domain, or a brand-named npm package. **B**: any other page on the brand's domain. **B?**: Figma, brand guide or press kit elsewhere. **C**: everything else. The agent may change it after opening the reference. |
| Re-runs | `status`, `use`, `notes`, `trust` of a reference and `status`, `results`, `notes` of a web search are kept; references and searches the agent added are kept. |

## scan-repo.mjs (step 2b)

| What | Rule |
|---|---|
| Walk | Depth ≤ 8, ≤ 30 000 files. Skips dependency, build, cache, coverage, test, snapshot, mock, generated and native-platform folders, hidden folders except `.storybook`, lockfiles, minified files, source maps, `.d.ts`, `*.test.*` and `*.spec.*`. |
| Sniff | Only text files whose name or extension suggests styles, tokens, theme, layout or docs are opened, first 200 KB only. A file whose first 600 characters say generated / do not edit is marked generated. |
| Tokens | Style Dictionary or Tokens Studio config (95); `*.tokens.json` or JSON with `$value`/`value` plus `$type`/`type` or color values (80-90); CSS/SCSS/Less with ≥ 20 custom properties (55-85, -20 when generated); ≥ 15 Sass variables (50-75); a JS/TS module in a token-named path with color values (60). A token-named path contains `tokens`, `design-tokens`, `foundations`, `primitives`, `variables`, `palette`, `colors`, `typography` or `spacing`. |
| Theme | `tailwind.config.*` (90), a CSS `@theme` block (88), `createTheme` / `extendTheme` / `createStitches` / `createGlobalTheme` (80), a `theme` module with colors (70). |
| Components | A source file (or `index` in a folder) named after a key kind: button, input/text-field, select/dropdown, card, checkbox/radio/switch, modal/dialog, badge/tag/chip. 70 inside a component folder (`components`, `ui`, `primitives`, `atoms`...), else 50, minus 3 per level below 5. Best file per kind only. |
| Shell | Header/navbar/top-bar, footer, layout/app-shell/sidebar files as above, and the framework's root layout (`app/layout`, `pages/_app`, `App.tsx`, `app.vue`, `layouts/default.vue`: 85). |
| Stories, docs, logo | Storybook `preview`/`main` (80) and one story per key component (60); Markdown under readme/docs/guidelines/brand/foundations with ≥ 3 mentions of brand, token, color, typography, voice... (30-80); `logo*`/`brand*`/`wordmark*`/`symbol*` SVG (80). |
| Budget | ≤ 25 files, categories in the order tokens, theme, styles, fonts, components, shell, stories, docs, logo, with caps 8, 3, 2, 2, 6, 3, 2, 3, 1; highest score first, shorter path on a tie. Files over 200 KB are marked "first 200 lines only". |
| Kind | Design system when 2+ of: a token build tool, 2+ token files, 10+ stories, a package name with design-system/tokens/ui/components, a published library with < 5 routes, and at least as many as the application signals; application when it has 5+ route files, an application framework or a `dev` script. |
| Re-runs | `status` and `notes` of budget files, and files the agent added (`added: true`), are kept. |

## Color modes (lib/modes.mjs, used by discover.mjs and scan-repo.mjs)

| What | Rule |
|---|---|
| Mode block | A CSS block that declares 3+ custom properties under a mode selector: `.dark`/`.light`, `.theme-<x>`/`.mode-<x>`, `[data-theme=<x>]`, `[data-mode=<x>]`, `[data-color-mode=<x>]`, `[data-color-scheme=<x>]`, `[data-bs-theme=<x>]`, `[data-mui-color-scheme=<x>]`. The mode name is `<x>`; the largest block per name is kept. |
| System mode | An `@media (prefers-color-scheme: dark\|light)` block with 3+ custom properties. |
| Mode files (repository) | A token, theme, color or mode file whose path has `dark`, `light`, `night` or `day` as a segment. |
| Dark capture | `capture.mjs --color-scheme=dark` emulates the system preference and writes `capture-dark/` and `*-dark-*.png`: evidence only, never mapped automatically. |
| Report (T12) | ✅ when the design system has `modes/*.json`; ❌ when a mode was seen (site CSS, repository, dark capture) and there is no mode file; ➖ otherwise. |

## capture.js (step 3)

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

## analyze.mjs (step 4)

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

## Density (capture.js `density` block → lib/density.mjs → analyze.mjs)

Density is measured on the rendered page, never guessed from the spacing histogram. Header and footer are excluded and the content region is between them; a `<header>` only counts as the page header when it starts in the top 200px, a `<footer>` only when it starts in the lower half of the page (a header inside a card is content).

**Captured per page and width** (CSS px at that viewport):

| Measure | How |
|---|---|
| Ink coverage % | "Ink" = text line boxes (`Range.getClientRects`), media ≥ 16px, fields and buttons. Marked on an 8px grid; % of the content column (where ink sits horizontally) that has ink. Backgrounds and padding count as space; so does hero/backdrop media larger than 35% of a screen. Reported, **not scored** (see below). |
| Text / actions / media per screen | Characters, links+buttons+fields, media, divided by page height in viewport heights. Also the first-fold counts. |
| Space between blocks | Runs of empty 8px rows inside the content column; median, p75, p90. p75 is scored (median is usually line/paragraph spacing). |
| Band padding | For each page band: empty space from its edge to its first/last ink; median of top and bottom. |
| Card inset | Boxes 120px wide up to 66% of the viewport (up to the viewport minus 16px on narrow viewports, where cards are full width) that paint a surface (own background different from the parent's, shadow, or full border) with ink inside: min(left, bottom) gap to the ink (top skipped: images are often flush; the left gap ignores edge-to-edge media). |
| Control heights | Median height of button-like elements and of fields. |
| Row height | Children of `ul/ol/tbody/dl/[role=list]` with ≥ 3 stacked children; median height. Scored only with ≥ 6 rows. |
| Columns, chars per line, body line height | Most common count of ≥ 2 side-by-side siblings of similar width; median characters per rendered line for texts ≥ 80 chars; line-height ÷ size of the body text style. Reported, only line height is scored. |

**Scale** (fixed and absolute; general UI rules of thumb, not tuned on any design system's data). Each metric scores 1 airy, 2 comfortable, 3 compact, 4 dense:

| Metric | airy | comfortable | compact | dense |
|---|---|---|---|---|
| Text per screen | < 500 chars | < 1200 | < 2500 | ≥ 2500 |
| Actions per screen | < 8 | < 16 | < 30 | ≥ 30 |
| Space between blocks (p75) | ≥ 120px | ≥ 64px | ≥ 32px | < 32px |
| Band padding | ≥ 80px | ≥ 48px | ≥ 24px | < 24px |
| Card inset | ≥ 32px | ≥ 20px | ≥ 12px | < 12px |
| Button height | ≥ 52px | ≥ 44px | ≥ 36px | < 36px |
| List/table row height | ≥ 72px | ≥ 56px | ≥ 40px | < 40px |
| Body line height | ≥ 1.6 | ≥ 1.45 | ≥ 1.3 | < 1.3 |

- **Narrow viewports** (≤ 767px, phones) hold less per screen and use less space for the same design, so their cuts scale: content metrics (text and actions per screen) × 0.4, space metrics (gaps, band padding, card inset) × 0.6; size metrics (button and row height, line height) stay. Without this every site reads one step denser on mobile.
- **Ink coverage is not scored.** On real pages photos, icons and logos saturate it: in the 2026-11-30 check on three very different sites (an institutional portal, a product site, a news portal) it was 37-54% on every page, so it does not separate a sparse page from a busy one. It stays in the report as context.
- Page score = mean of the metrics it has (missing ones are left out, never defaulted). Label: < 1.75 airy, < 2.4 comfortable, < 3.1 compact, else dense.
- Design system score = the same scale on the **median of each raw value** across the captured pages at the widest width; the narrowest width is reported separately (mobile).
- Pages whose labels differ by 2+ steps → `divergent`: the site has areas of different density (e.g. a marketing home and a dense logged-in area). Scaffold then writes the per-page labels into the portal's RULES.md "Density" and suggests one portal per area.
- Output: `analysis.density` (values, scores, per page), the "Density" section of analysis.md, the DESIGN.md "Density" line (label + numbers) and the portal RULES.md "Density" section. No tokens: density is described, not tokenized (decision 2026-11-30).
- Captures made before this block existed have no `density`; analyze says "not measured" and leaves the fields to step 10.


## map.mjs (step 5)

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

## report.mjs (step 7)

| Item | Rule |
|---|---|
| Token groups (T1-T10) | Contract required + optional tokens of the group plus any extra token in `mapping.json`. ✅ every token observed, derived or adjusted with medium/high confidence; 🟡 any token is an assumption, a decision or low confidence; ❌ a required token is missing or holds a `{{...}}` placeholder (blocking); ➖ the group has no required token and none was found. |
| Contrast (T11) | Pairs in `mapping.json` `contrast` below 4.5:1 before adjustment are 🟡 (the contrast decisions fix them). |
| Repository (S8-S10) | S8 🟡 when a scan limit was hit. S9 ❌ while a budget file is `todo`. S10 ✅ when `repo-findings.md` has its six sections. A written `repo-findings.md` also makes S4 ✅. |
| Sources (S1-S7) | S1 ✅ when every page × viewport has a capture (blocking when none). S2/S3 ❌/🟡 while a web search or a reference is `todo`. S4 ✅ when a trust-A reference is `used`; 🟡 when only brand-prefixed CSS variables exist. S5 ✅ when a trust-B reference is `used`. S7 🟡 while `BRIEF.md` has `{{...}}` fields. |
| Interpretation (I1-I14) | From `analysis.json`, `decisions.json` and the six sections of `interpretation.md`. A blocking decision blocks. |
| Brand rules (R1-R5) | ✅ when a `used` reference lists the matching `use` (`voice`, `rules`) or the matching `BRIEF.md` section (9 voice, 6 imagery, 2 colors, 11 constraints) has no `{{...}}`. R1 ✅ only when `assets.json` says `status: real` and a logo file exists. |
