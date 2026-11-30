# Step 4: Find the tokens

**Goal:** turn the raw captures into measured facts: the values a design system is made of.
**Who:** script. **Tool:** `node analysis/scripts/analyze.mjs`. **Output:** `_extraction/analysis.json`, `analysis.md`.

```bash
node analysis/scripts/analyze.mjs acme
```

It finds: theme (dark/light) and bands of the other tone, text colors per background, button variants ranked, card and
field styles, type scale, radii, spacing unit, layout widths, density, motion, status colors, the palette with its CSS
variable names, fonts and their license status, the shell (header, navigation, footer) and the page bands.

## Do

1. Read `analysis.md` top to bottom.
2. If something is clearly wrong (a cookie banner ranked as the primary button, a missing page, an empty footer), fix
   `intake.json` and re-capture (step 3) instead of correcting it later.
3. Compare with the trust-A sources of step 2 (`sources.md`): if the brand's token package or Storybook names a value
   the site also uses, write the match in that reference's `notes`. If they disagree, the site wins; note it too, it
   becomes a row in `ASSUMPTIONS.md`.

The rules are in [RULES.md](../RULES.md) (section "analyze.mjs").

## Done when

- `analysis.md` describes the pages you captured and nothing in it is an obvious capture error.

Next: [step 5, map to the token contract](05-map.md).
