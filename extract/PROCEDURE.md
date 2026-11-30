# Procedure: website → design system harness

The fixed, step-by-step way to turn a public website into a design system in this repository
(`design-systems/<ds>/`), ready for `scripts/build.mjs`. Scripts do every step that can be measured;
the LLM only does step 5 (interpretation) and step 8 (reference code), each with a closed checklist.

Everything a step produces lives in `design-systems/<ds>/_extraction/` (never shipped in a harness), so any
run can be audited and repeated: same captures in, same drafts out.

| # | Step | Who | Command | Output |
|---|---|---|---|---|
| 1 | Intake | script | `node extract/new.mjs <ds> <url> [--pages=...]` | `_extraction/intake.json` |
| 2 | Capture | script (Playwright) or browser + person | `node extract/capture.mjs <ds>` | `_extraction/capture/*.json`, `screenshots/` |
| 3 | Analyze | script | `node extract/analyze.mjs <ds>` | `analysis.json`, `analysis.md` |
| 4 | Map to the token contract | script | `node extract/map.mjs <ds>` | `tokens.draft.json`, `mapping.json`, `decisions.json/.md`, `ASSUMPTIONS.draft.md` |
| 5 | Interpret | **LLM** (or a person) | follow `extract/INTERPRET.md`, then re-run `map.mjs` | answered `decisions.json`, `interpretation.md` |
| 6 | Scaffold | script | `node extract/scaffold.mjs <ds> [--stacks=...]` | the design system folder, with measured fields filled |
| 7 | Check | script | `node extract/check.mjs <ds>` | to-do list (exit 1 while something blocks the build) |
| 8 | Write the judgment fields and references | **LLM** (or a person) | fill every `{{...}}` that check lists; write the shell and component references | complete design system |
| 9 | Build and verify | script | `node scripts/build.mjs <harness> --strict` | `dist/<harness>/` |
| 10 | Eval (optional) | script + agent | `eval/` suite, one cheap run | score with vs without harness |

Rules used by steps 3 and 4 are listed in [RULES.md](RULES.md). Change a rule there and in the script together.

**Isolation rule.** A new design system is built only from `core/`, its own `BRIEF.md` and its own brand's pages. Never read, copy or adapt files from another folder in `design-systems/` (tokens, DESIGN.md, references, templates, decisions), even for a sister brand or a similar layout: other brands' choices leak in as unexplained assumptions. If something is missing, ask the brand owner or record it in ASSUMPTIONS.md; when a pattern is useful to every brand, move it to `core/` first.

## 1. Intake

```bash
node extract/new.mjs acme https://www.acme.com/ --pages=https://www.acme.com/products/,https://www.acme.com/contact/ \
  --name="Acme" --portal=institutional --portal-type=institutional --locale=en-US
```

- Pick **the home plus 1 to 3 inner pages** that show what the home does not: a product or article page, and a page
  with a form. More pages add cost to step 2 only when you capture by hand.
- Viewports default to 1440 and 390 (desktop and mobile). Add 1024 only if the site changes layout there.
- Edit `intake.json` to add `dismiss` selectors for cookie banners (e.g. `"text=Accept"`), so they do not count as
  the site's components. The banner is still captured if you leave it; analysis treats it like any other button.

## 2. Capture

**Automatic (recommended, no LLM cost):** once per machine `cd extract && npm install && npx playwright install chromium`, then

```bash
node extract/capture.mjs acme
```

It opens each page at each viewport, scrolls to the end so lazy sections render, runs `extract/capture.js` and saves
`capture/<page>@<width>.json` plus a first-fold and a full-page screenshot.

**Manual (no install):** open each page at the viewport width (DevTools device toolbar, or the Claude app's built-in
browser), wait until the page stops changing (late web components can take a few seconds), scroll to the bottom and
back, wait again, paste the whole of `extract/capture.js` in the console and save the returned
string as `capture/<page-slug>@<width>.json` (the slug is in `intake.json`). In Chrome DevTools,
`copy(<paste capture.js here>)` puts the result in the clipboard. When an agent does this through a browser tool, the
JSON passes through its context (about 20 KB per capture), so capture the fewest pages that cover the components.

What the snippet records (and nothing else): CSS custom properties (computed on `:root` and declared in readable
stylesheets, `var()` resolved), font faces and where they are served from, computed styles of text, buttons,
fields and painted surfaces (identical styles counted once), borders, radii, shadows, spacing, transitions,
container widths, the header/navigation/footer outline and the page bands. It never stores images or page HTML.

## 3. Analyze

```bash
node extract/analyze.mjs acme
```

Turns the captures into facts: theme (dark/light), text colors per background, button variants ranked, card and
field styles, type scale, radii, spacing unit, layout widths, status colors, palette with CSS variable names,
shell and bands. Read `analysis.md`: if something is clearly wrong (a cookie banner ranked as the primary button,
a missing page), fix the intake and re-capture instead of correcting it later.

## 4. Map to the token contract

```bash
node extract/map.mjs acme
```

Fills every token of `core/token-contract.json` by fixed rules. Each token gets an **origin** (observed, derived,
adjusted, decision, assumption), a **confidence** and its **evidence** in `mapping.json`. What a rule cannot decide
becomes a decision in `decisions.json`, with options and a default. A decision with no default (for example a
proprietary font) is **blocking**: the token gets a `{{DECISION_<id>}}` placeholder and the build fails until it is
answered.

## 5. Interpret (the only LLM step before scaffolding)

Give the LLM `extract/INTERPRET.md`. It reads `analysis.md`, `decisions.md` and the screenshots only (no browsing,
no raw CSS), answers `decisions.json` and writes `_extraction/interpretation.md` (identity, color ratio, component
list, shell, templates). Then:

```bash
node extract/map.mjs acme   # applies the answers; choices are kept across re-runs
```

A person can do this step instead: every decision is a multiple choice with a default.

## 6. Scaffold

```bash
node extract/scaffold.mjs acme --stacks=react-shadcn-tailwind,html-tailwind
```

Writes `tokens.json`, `ASSUMPTIONS.md`, `DESIGN.md`, `components/{button,card,form}/COMPONENT.md` (measured anatomy
and variants), `portals/<portal>/{PRODUCT,RULES}.md`, the shell `SKELETON.md` (measured regions and navigation
items), one `TEMPLATE.md` per captured page (rows from the measured bands) and one harness per stack. It never
replaces an existing file without `--force`.

## 7. Check

```bash
node extract/check.mjs acme
```

Lists what still blocks the build: open decisions, every `{{...}}` field by file, missing shell components and
component references per stack. It also traces each token in `tokens.json` back to `mapping.json` and flags any
value that was changed by hand without a matching row in `ASSUMPTIONS.md`.

## 8. Write the judgment fields and the references (LLM)

The LLM fills only what `check.mjs` lists, using `_extraction/interpretation.md` and `analysis.md`:

- Prose fields of `DESIGN.md`, `PRODUCT.md`, `RULES.md`, the component guidelines, the skeleton and the templates.
  Refer to tokens by contract name, never by hex. Keep `DESIGN.md` around 80 lines (the build fails above 200 lines
  with the generated frontmatter).
- The shell component for each stack in `portals/<portal>/skeletons/<portal>-shell/references/<stack>/`
  (start from `blueprints/skeleton/starters/topbar/references/<stack>/` and apply the measured regions), with the real navigation
  and footer items. Always include the `html-tailwind` shell, even when no harness uses that stack: the build turns it
  into the self-contained `shells/<id>.html` of every harness.
- One reference per component guideline that names a `reference:` (`references/<stack>/<stem>.*`).
- When a value changes after extraction (e.g. a contrast fix), update `tokens.json` **and** its row in
  `ASSUMPTIONS.md`; `check.mjs` verifies the pair.

Re-run `check.mjs` until it says "Nothing blocks the build".

## 9. Build and verify

```bash
node scripts/build.mjs acme-institutional-react --strict
```

Fix every warning (contrast, missing references). Then render one page with the harness (see `test/`).

## 10. Eval (optional)

Add one scenario in `eval/scenarios/` and run the suite once with Claude Code only (about US$1.5 per run; stop early
if the first run already shows the problem).

## Measuring the pipeline against a hand-built design system

```bash
node extract/check.mjs <ds> --compare=<reference-ds>
```

compares the extracted draft with another design system's `tokens.json` token by token (colors equal within
deltaE 2, sizes within 10%). In internal tests on real sites (2 pages at 1440px each), a dark institutional site
matched 44 of 51 required tokens of a hand-built design system after 4 answered decisions, and a light news portal
matched 41 of 51.

## Self-test

```bash
node extract/selftest.mjs
```

Runs steps 1 to 7 on every fixture in `extract/test/sites/<id>/` (each an `index.html` plus an `expect.json` with the
tokens a person would pick by hand) in a temporary copy of the repository (needs Playwright), so a rule change that
breaks one kind of site is caught before it is used. The fixtures are different archetypes on purpose: dark
institutional, light store, dense news. `--site=<id>` runs one; `--print` dumps every token (to write a new
`expect.json`). Add a fixture when a real site of a new kind breaks a rule.
