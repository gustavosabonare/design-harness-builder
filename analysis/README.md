# Design system analysis

How to study a brand's design system **before** building its harness, from its live site, from a code repository (an
application that uses the design system, or the design system itself), or both: find the best references, read the
tokens from them, interpret what the numbers mean, report what was and was not found, and only then write the design system
folder (`design-systems/<ds>/`) that `scripts/build.mjs` turns into a harness.

Scripts do every step that can be measured. The agent (or a person) does three steps that need judgment, each with a
closed checklist: searching the web for references (step 2), reading a fixed budget of repository files (step 2b),
interpreting the measurements (step 6) and writing the
prose and reference code (step 10). Each step has its own instructions in [steps/](steps/).

Everything a step produces stays in `design-systems/<ds>/_extraction/` (never shipped in a harness), so any run can be
audited and repeated: same captures in, same drafts out.

## Steps

| # | Step | Who | Tool | Output in `_extraction/` |
|---|---|---|---|---|
| 1 | [Intake](steps/01-intake.md) | script | `node analysis/scripts/new.mjs <ds> [<url>] [--repo=<folder>]` | `intake.json` |
| 2 | [Discover references](steps/02-discover.md) | script + **agent** | `node analysis/scripts/discover.mjs <ds>`, then web searches | `sources.json`, `sources.md` |
| 2b | [Scan a code repository](steps/02b-repository.md) (when there is one) | script + **agent** | `node analysis/scripts/scan-repo.mjs <ds>`, then read the budget | `repo.json`, `repo.md`, `repo-findings.md` |
| 3 | [Capture the site](steps/03-capture.md) | script (Playwright) or browser + person | `node analysis/scripts/capture.mjs <ds>` | `capture/*.json`, `screenshots/` |
| 4 | [Find the tokens](steps/04-analyze.md) | script | `node analysis/scripts/analyze.mjs <ds>` | `analysis.json`, `analysis.md` |
| 5 | [Map to the token contract](steps/05-map.md) | script | `node analysis/scripts/map.mjs <ds>` | `tokens.draft.json`, `mapping.json`, `decisions.json/.md`, `ASSUMPTIONS.draft.md` |
| 6 | [Interpret](steps/06-interpret.md) | **agent** (or a person) | answer `decisions.json`, re-run `map.mjs` | `interpretation.md` |
| 7 | [Report](steps/07-report.md) | script | `node analysis/scripts/report.mjs <ds>` | `REPORT.md`, `report.json` |
| 8 | [Scaffold](steps/08-scaffold.md) | script | `node analysis/scripts/scaffold.mjs <ds> [--stacks=...]` | the design system folder |
| 9 | [Check](steps/09-check.md) | script | `node analysis/scripts/check.mjs <ds>` | to-do list (exit 1 while something blocks the build) |
| 10 | [Write the judgment fields](steps/10-judgment.md) | **agent** (or a person) | fill what `check.mjs` lists | complete design system |
| 11 | [Build the harness](steps/11-build.md) | script | `node scripts/build.mjs <harness> --strict` | `dist/<harness>/` |
| 12 | [Eval (optional)](steps/12-eval.md) | script + agent | `eval/` suite, one cheap run | score with vs without harness |

Steps 1 to 7 are the **analysis**: they only write to `_extraction/` and end with `REPORT.md`, the checklist of what was
found, inferred or is missing. Steps 8 to 12 **build the harness** from it. Re-run `report.mjs` after any step to see the
checklist move.

```bash
node analysis/scripts/new.mjs acme https://www.acme.com/ --pages=https://www.acme.com/products/ --name="Acme" [--repo=../acme-web]
node analysis/scripts/discover.mjs acme    # then run the web searches it lists (step 2)
node analysis/scripts/scan-repo.mjs acme   # only with --repo in the intake: then read the budget (step 2b)
node analysis/scripts/capture.mjs acme
node analysis/scripts/analyze.mjs acme
node analysis/scripts/map.mjs acme         # step 6: the agent answers decisions.json, then map.mjs again
node analysis/scripts/report.mjs acme      # the checklist: _extraction/REPORT.md
node analysis/scripts/scaffold.mjs acme --stacks=react-shadcn-tailwind,html-tailwind
node analysis/scripts/check.mjs acme
```

## Which source wins

| Trust | Source | Used for |
|---|---|---|
| **A** | The live site or the repository as rendered (captures), and code the brand ships: its repository, its own token package, its Storybook, the CSS variables of its own stylesheets | Values (colors, sizes, fonts, radius, spacing), token and component names |
| **B** | Official documents: the brand's design system site, brand guide, press kit, official Figma | Rules and intent a page cannot show (usage, ratios, voice, logo clear space); names of tokens and components |
| **C** | Everything else: third-party write-ups, community Figma copies, look-alike packages | Hints of where to look; never a value |

When sources disagree on a value, **the rendered result wins** (the live site, or the repository running locally), including over the brand brief and over an official document
(documents go stale; the site is what users see). The repository's source files rank just below it: they say what
the code intends, the render shows what users get. Record the disagreement in `ASSUMPTIONS.md`. A brief or document wins
only on what a page cannot show.

## Rules

- **Isolation.** A new design system is built only from `core/`, its own `BRIEF.md`, its own `_extraction/` and its own
  brand's sources. Never read, copy or adapt files from another folder in `design-systems/` (tokens, DESIGN.md,
  references, templates, decisions), even for a sister brand or a similar layout: other brands' choices leak in as
  unexplained assumptions. A gap goes to `ASSUMPTIONS.md` or back to the brand owner; a pattern useful to every brand
  moves to `core/` first.
- **Local only.** `design-systems/<ds>/` is git-ignored (only `design-systems/README.md` is published), and so are
  `_extraction/capture/` and `_extraction/screenshots/`. Brand files, logos and fonts are never committed.
- **No copying.** Logos, photos, legal text and phone numbers are never copied from the site or a document; tokens and
  measurements are.
- **Every rule a script applies** is in [RULES.md](RULES.md). Change a rule there and in the script in the same commit.

## Files

```
analysis/
  README.md        this page: the steps and the rules
  steps/NN-*.md    one page per step: goal, input, tool, what to do, output, done when
  RULES.md         every rule the scripts apply, in plain words
  scripts/         new, discover, scan-repo, capture (+ capture.js, the in-page snippet), analyze, map, report, scaffold, check,
                   selftest; lib/ holds the shared helpers (color math, density)
  test/sites/      fixture sites for the self-test (local only)
  package.json     Playwright, the only dependency (capture.mjs)
```

## Measuring the pipeline against a hand-built design system

```bash
node analysis/scripts/check.mjs <ds> --compare=<reference-ds>
```

compares the extracted draft with another design system's `tokens.json` token by token (colors equal within deltaE 2,
sizes within 10%). This is the one place where two design systems meet, and only to measure the scripts: never use it
while building a design system. In internal tests on real sites (2 pages at 1440px each), a dark institutional site
matched 44 of 51 required tokens of a hand-built design system after 4 answered decisions, and a light news portal
matched 41 of 51.

## Self-test

```bash
node analysis/scripts/selftest.mjs
```

Runs every scripted step (discover offline, steps 6 and 10 answered from `expect.json` or skipped) on every fixture in `analysis/test/sites/<id>/` (each an `index.html` plus an `expect.json`
with the tokens a person would pick by hand) in a temporary copy of the repository (needs Playwright), so a rule change
that breaks one kind of site is caught before it is used. The fixtures are different archetypes on purpose: dark
institutional, light store, dense news. `--site=<id>` runs one; `--print` dumps every token (to write a new
`expect.json`). Add a fixture when a real site of a new kind breaks a rule.
