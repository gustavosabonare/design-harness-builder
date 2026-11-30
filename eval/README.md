# eval/

Runs many page generations **independently** and compares the results side by side: with and without the harness, across tools, across models and across repeats of the same request.

## Pieces

| Folder / file | What it is |
|---|---|
| `scenarios/*.json` | One page request: prompt, harness id, what the page is expected to have |
| `suites/*.json` | The matrix: scenarios × variants (`with`/`without`) × agents × repeats |
| `agents/*.json` | How to call each tool non-interactively (Claude Code, Codex, Gemini CLI), `manual` (Cursor and others) and `fixture` (no AI, to test the pipeline) |
| `base-project/` | Vite + React 19 + Tailwind v4 + shadcn/ui. Every run starts from a clean copy of it |
| `common-instructions.md` | Rules appended to every prompt (where to write, do not install packages, run the build) |
| `judge/` | Rubric and configuration for the AI judge (optional) |
| `fixtures/` | One good page and one bad page, used by the `demo` suite |

## First time

```bash
cd eval
npm install
npx playwright install chromium
cd ..
node eval/eval.mjs setup      # installs the base project and the shadcn components (once)
node eval/eval.mjs all demo   # tests the pipeline without spending AI
```

Open `../harness-eval-runs/demo/report.html`.

## Running a real comparison

1. Adjust `suites/demo.json (or a suite of your own)`: which agents (and `model`, if you want to pin one), how many repeats, how many in parallel.
2. The tools must be installed and signed in on the machine (`claude`, `codex`, `gemini`).
3. Run:

```bash
node eval/eval.mjs all <suite>            # prepare, run, evaluate and write the report
node eval/eval.mjs all <suite> --judge    # same, plus rubric scores from an AI judge (Claude Code)
node eval/eval.mjs status <suite>         # state of each run
```

Each step can run on its own (`prepare`, `run`, `evaluate`, `report`) and only does what is pending; `--redo` forces it again.

### Tools without a headless mode (Cursor, Windsurf, chats)

Use the `manual` agent with a `label`: `{ "id": "manual", "label": "cursor" }`. `run` lists the folders and prompts; you open each `project/` folder in the tool, paste the prompt into a new conversation, then run `evaluate`. Only runs whose `App.tsx` changed are evaluated.

## Isolation

- Each run lives in `<out>/<suite>/<scenario>__<variant>__<agent>__r<n>/`, with `project/` (where the agent works) separate from `eval/` (prompt, log, screenshots, result). The agent never sees the evaluation material.
- The default output is `../harness-eval-runs`, **outside** this repository, so the agent cannot find the harness by walking up folders. Change it with `--out` or `HARNESS_EVAL_OUT`.
- `node_modules` is a link to the base project's (saves disk). That is why the common instructions forbid installing packages.
- `with` variant: the script builds the harness (`scripts/build.mjs`) and installs it the way the installer would: copies `dist/<harness>/` and wires `design/tokens.css` into the CSS. `without` variant: plain shadcn project, and the prompt gets `extra_without_harness` (e.g. "Use the brand's visual style.").
- Scenario field `brand_assets`: regex sources (case-insensitive) for the real brand's assets or proprietary fonts that must not appear in the code (e.g. a logo name or a proprietary font name). It feeds the `real_brand` check; an empty or missing list never matches, so one brand's terms never penalize another brand's page. Arbitrary Tailwind *variants* (`data-[state=open]:`, `aria-[invalid]:`, `has-[>svg]:`) are not counted as arbitrary values.
- Personal tool settings (e.g. `~/.claude/CLAUDE.md`, global Cursor rules) still apply. For a clean comparison, run with them disabled or identical for everyone.

## What is measured

**Automatic score (0 to 100)** (weights changed on 2026-11-29 to add the UX line: build 20→15, content 10→5; re-run `evaluate --redo` to compare older runs), the same for `with` and `without`, because the yardstick is the design system:

| Item | Points |
|---|---|
| Build ok | 15 |
| Typecheck ok | 5 |
| Colors outside the tokens (hex, rgb/oklch, Tailwind palette, `bg-white`) | 15 |
| Arbitrary values (`text-[37px]`) | 10 |
| Recreated components (raw `<button>`, `<input>` outside `components/ui`) | 10 |
| Generic copy or external images (Lorem, Product 1, Unsplash) | 5 |
| Inline `style={{}}` | 5 |
| Emoji | 5 |
| UI libraries outside the stack or real brand assets | 5 |
| UX rules checkable in code (`transition-all`, layout animation, blocked paste/zoom, `...` instead of `…`, `onClick` navigation, inputs without `autoComplete`, animation without reduced motion): 0 = 10, ≤3 = 5 | 10 |
| Accessibility (axe: serious/critical violations) | 10 |
| Console errors and horizontal scroll at 360px | 5 |

**Informational:** use of harness utilities (`type-*`, `rounded-control`...), semantic tokens used, duration, cost and turns (reported by Claude Code).

**Consistency across repeats:** visual similarity of the first fold at 1440px and similarity of the set of classes used. High = the same request produces similar pages.

**AI judge (`--judge`, optional):** 8 criteria scored 0 to 2 from `judge/rubric.md`, looking at the screenshots and the reference DESIGN.md. Becomes a 0 to 100 score.

## Report

`<out>/<suite>/report.html` has:
- the summary table per scenario, tool and variant
- the harness effect (with − without)
- a gallery per scenario, with one column per tool/variant and one row per repeat, links to 360/768/1440 and violation details

`summary.csv` has the same numbers for spreadsheets.

## Adding

- **Scenario:** a new `scenarios/<id>.json`, and put the id in the suite.
- **Tool:** a new `agents/<id>.json` with `command`, `model_args` (args to pin a model) and `input: "stdin"`.
- **Code check:** a new rule in `lib/checks.mjs` and its weight in `score()` in `lib/evaluate.mjs`.
