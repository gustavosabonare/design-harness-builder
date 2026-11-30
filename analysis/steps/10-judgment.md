# Step 10: Write the judgment fields and the references

**Goal:** fill what no script can: the prose rules, the shell and the component reference code.
**Who:** the agent (or a person). **Input:** the list from `check.mjs`, `_extraction/interpretation.md`,
`analysis.md`, `REPORT.md`, `sources.json` (references marked `used`) and `BRIEF.md`.

## Do

Fill only what `check.mjs` lists:

- Prose fields of `DESIGN.md`, `PRODUCT.md`, `RULES.md`, the component guidelines, the skeleton and the templates.
  Refer to tokens by contract name, never by hex. Keep `DESIGN.md` around 80 lines (the build fails above 200 lines
  with the generated frontmatter). Voice, imagery and usage rules come from the official sources and the brief
  (REPORT.md section "Brand rules a page cannot show"); without one, write what the screenshots show and add the row
  to `ASSUMPTIONS.md`.
- The shell, once, in HTML: `portals/<portal>/skeletons/<portal>-shell/references/html-tailwind/<portal>-shell.html`
  (start from `blueprints/skeleton/starters/topbar/references/html-tailwind/` and apply the measured regions), with the
  real navigation and footer items. Do not write a `.tsx` shell: the build generates the React component and the
  self-contained `shells/<id>.html` from this file.
- One reference per component guideline that names a `reference:` (`references/<stack>/<stem>.*`).
- When a value changes after the analysis (e.g. a contrast fix), update `tokens.json` **and** its row in
  `ASSUMPTIONS.md`; `check.mjs` verifies the pair.

Never read another design system's files for a model: start from `blueprints/` and `core/`.

## Done when

- `node analysis/scripts/check.mjs <ds>` says "Nothing blocks the build".

Next: [step 11, build](11-build.md).
