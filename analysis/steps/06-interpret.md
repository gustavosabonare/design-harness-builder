# Step 6: Interpret (instructions for the agent)

**Goal:** make the few judgments a script cannot: answer the open decisions and say what the measurements mean.
**Who:** the agent (or a person: every decision is a multiple choice with a default).
**Output:** answered `_extraction/decisions.json`, `_extraction/interpretation.md`; then re-run `map.mjs`.

You turn measured facts into the few judgments a script cannot make. You do **not** browse the site, read its CSS
or re-measure anything: the captures already did that, and re-measuring is what makes extractions expensive and
inconsistent. If a fact you need is missing, write it under "Gaps" and stop; a person re-captures.

## Read, in this order (nothing else)

1. `design-systems/<ds>/_extraction/intake.json`: brand name, portal, pages.
2. `design-systems/<ds>/_extraction/analysis.md`: all measured facts.
3. `design-systems/<ds>/_extraction/decisions.md`: the open questions, with options and defaults.
4. `design-systems/<ds>/_extraction/screenshots/*-fold.png` (if present): only to judge identity and imagery.
5. `core/token-contract.md`: token names and their roles.
6. `design-systems/<ds>/_extraction/sources.md`, and the `notes` of the references marked `used`: what official sources
   say. Use them to settle a decision the measurements leave open (e.g. the brand guide names the secondary color).
   The site still wins on a value it shows; a disagreement goes in the decision's `note`.
7. `design-systems/<ds>/_extraction/repo-findings.md` (if present, step 2b): what the brand's code says (token names,
   component variants, written rules). Same priority: the rendered result wins on a value it shows.
8. `design-systems/<ds>/BRIEF.md` (if present): the brand owner's rules. Same priority: the site wins on values.

## Do

### A. Answer `decisions.json`

For every decision set `choice` to one option id; set `value` when the option needs one; write a one-line `note`
with the evidence (quote the line of `analysis.md`). Rules:

- **Fonts not served by a public font CDN:** choose `substitute` and name an open font (Google Fonts) with the same
  construction (geometric, grotesque, humanist, serif...) and x-height. Never keep a proprietary font.
- **Contrast:** keep the default `fix` unless the color is only ever used for large text or icons.
- **Derived type sizes:** accept the default unless the screenshots clearly show a bigger hero headline.
- **Brand-only colors:** `add` only colors with a clear role you can name in 1-2 words (e.g. `deep` for a darker
  hero band, `primary-subtle` for a tinted pill). Decorative, campaign or one-off colors stay `ignore`.
- **Mixed light/dark bands:** keep `yes` when bands of the other tone hold real content (cards, forms).

Then run `node analysis/scripts/map.mjs <ds>` and confirm it reports 0 blocking decisions.

### B. Write `design-systems/<ds>/_extraction/interpretation.md`

Use exactly these sections. Name tokens by contract name, never by hex. Under 80 lines.

```markdown
# Interpretation: <brand>

## Identity
<3-5 sentences: personality, how pages feel, the one thing that sets this brand apart. From the screenshots.>
In one line: <direction sentence>

## Color ratio
<e.g. "85% dark neutrals (background, card), primary only for the one main CTA per band, light bands for tiers and forms">

## Components
| Component | Base (core id) | Why it is its own component | Measured in analysis.md |
|---|---|---|---|
| button | button | ... | Buttons table rows 1-3 |
<only components that appear on 2+ pages or 3+ times; generic ones (link, icon) are not components>

## Shell
<header behavior (fixed, translucent...), navigation items to keep, footer columns; from the Shell section>

## Templates
| Template id | From page | Page goal | Primary action |
|---|---|---|---|

## Gaps
<facts that are missing (e.g. a dark mode seen in the CSS is never measured: write it here so step 10 handles it) (e.g. no form captured, hover states unknown). Never fill a gap with a guess here.>
```

## Do not

- Do not edit `tokens.draft.json`, `mapping.json` or any design system file in this step: tokens change only
  through `decisions.json` + `map.mjs`, so every value stays traceable.
- Do not add tokens outside `core/token-contract.json`; brand-only values go under `brand.color.<name>` via a
  brand decision.
- Do not copy logos, photos, legal text or phone numbers from the site.

## Done when

- `node analysis/scripts/map.mjs <ds>` reports 0 blocking decisions.
- `interpretation.md` has all six sections and cites `analysis.md` for every component.

Next: [step 7, report](07-report.md).
