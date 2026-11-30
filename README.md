# Design Harness Builder

A structure for building **design harnesses**: packages of instructions, tokens and skills that teach an AI to generate web pages with the right identity and components, the same way every time.

## Layout

```
blueprints/           Empty forms with {{...}} fields for each piece below (not shipped)

core/                 Shared by every design system. Names no brand.
  token-contract.*    Token names every design system must use
  craft/              Universal quality, anti-AI-slop and accessibility rules (+ review skill)
  ux/                 Universal UX rules, one file per topic (forms, states, navigation, data...) -> `ux` skill
  stacks/<stack>/     How to implement in one technology (STACK.md skill + generator.mjs):
                      react-shadcn-tailwind, html-tailwind (HTML + Tailwind CDN prototypes)
  components/<id>/    Baseline component guidelines (COMPONENT.md: button, form, card), stack-agnostic
  templates/          Page templates that work with any design system (optional)
  output/             AGENTS.md template and tool bridges (Claude Code, Cursor, Gemini CLI)

design-systems/<ds>/  Everything that belongs to ONE design system
  BRIEF.md            The brand brief: the input everything else is written from (not shipped)
  DESIGN.md           Identity and base rules (Google DESIGN.md format)
  tokens.json         Base token values (DTCG, contract names), in the default color mode
  modes/<mode>.json   Other color modes (e.g. dark): only the colors that change (optional)
  ASSUMPTIONS.md      Where each value came from (not shipped)
  assets.json         Logo, fonts and icon library (status real or placeholder); files in assets/
  components/<id>/    Component guidelines (COMPONENT.md: when to use, variants, states, content, a11y)
  ux/<topic>.md       UX differences or extra topics for this design system (optional)
  references/<stack>/ Component examples for this design system, one folder per stack
  skeletons/          Page shells shared by the portals of this design system (optional)
  templates/          Page templates for any portal of this design system
  portals/<portal>/   One product/portal that uses the design system
    PRODUCT.md        Audience, tone of voice, sample content
    tokens.json       Only the overrides (e.g. a "slim" or "large" scale)
    modes/<mode>.json Only the portal's color overrides for that mode (optional)
    RULES.md          Only the rules that change vs DESIGN.md
    assets.json       Only the asset overrides (e.g. the portal's own logo)
    components/<id>/  Portal-only component guidelines (or portal rules for a DS component)
    skeletons/<id>/   The portal shell: SKELETON.md + references/html-tailwind/<id>.html (the only hand-written shell)
    references/<stack>/, templates/   Portal-only components and page templates
  harnesses/<id>.json Picks design system + portal + stack + skeletons + templates
  _extraction/        What the extraction pipeline captured and decided for this design system (not shipped)

scripts/build.mjs     Builds a harness into dist/<id>/
analysis/             Design system analysis before the harness: steps/, scripts/ (discover, scan-repo,
                      capture, analyze, map, report, scaffold, check) and RULES.md; see analysis/README.md
dist/                 GENERATED, not versioned. Copy dist/<id>/ into the app repository.
eval/                 Runs isolated page generations with/without a harness and compares them
test/                 Manual test guide
```

**Rule of thumb:** if something only makes sense for one design system, it lives in `design-systems/<ds>/`; if only for one portal, in its `portals/<portal>/` folder. `core/` only holds what works for everyone.

## How a harness is assembled

The build merges three layers, from shared to specific: `core/` → `design-systems/<ds>/` → `portals/<portal>/`.

- **Tokens:** the portal's `tokens.json` is merged over the design system's (a token in the portal replaces the same token), then validated against the contract.
- **DESIGN.md:** the design system's `DESIGN.md` plus a final "Portal rules" section built from the portal's `RULES.md`. On conflict, the portal rule wins.
- **Skeletons:** the page shell (topbar, sidebar, footer and the content slot), written **once, in HTML** (`skeletons/<id>/references/html-tailwind/<id>.html`); never write a `.tsx` shell. Each skeleton in the harness is looked up in the portal, then the design system (a shell is always brand-specific; `blueprints/skeleton/starters/` has generic `topbar` and `sidebar-topbar` shells to copy from), and becomes a `skeleton-<id>` skill with its shell for the stack. The shell is written once, in HTML; React harnesses get it as a generated component (below). The first one listed is the default; a template can pick another with `skeleton:` in its frontmatter. Templates only describe the content slot, so every generated page reuses the same navigation instead of inventing one.
- **Self-contained shells:** every skeleton also ships as `dist/<id>/shells/<skeleton>.html`, whatever the harness stack (React included): the skeleton's `html-tailwind` reference with the brand slot filled, the CSS compiled in (Tailwind preflight, the harness theme and component classes, the utilities the file uses, the design system's `stack-only` stylesheets), and the logo and self-hosted fonts embedded as data URIs. It opens and works by itself (web fonts from a font service are its only network request), so the shell is never redrawn: copy it, write the page inside `<main id="content">`. That is why every skeleton needs an `html-tailwind` reference; without one the build warns. It also warns when `[BRACKETED]` navigation or footer items are left. React harnesses also get the same shell as a generated component, `.agents/skills/skeleton-<id>/references/<id>.tsx`: the HTML markup rendered as-is, the page rendered into its `<main>` with a portal, the shell's inline scripts run once on mount, the compiled CSS in a `<style>`. Nobody writes or converts a `.tsx` shell, so React and HTML always show the same shell (a hand-written `.tsx` in a skeleton is ignored when the HTML exists). Compiling needs `tailwindcss` (`npm install` at the repo root, no other dependencies); without it the shell falls back to the Tailwind CDN and the build warns.
- **Assets:** the portal's `assets.json` is merged over the design system's (logo per variant, fonts per family, icons as a whole). Files (logo, `.woff2`, icon SVGs) are copied to `dist/<id>/design/assets/`; self-hosted fonts become `design/fonts.css` (`@font-face`), web fonts become `<head>` tags. All of it goes to the `assets` skill, which the stacks and skeletons follow for the brand slot, fonts and icons (Lucide when nothing else is declared). `status: placeholder` (the default for an `approximate` brand) tells the AI the identity is a stand-in; `real` means licensed files for this project. The build warns when a font token's family has no declared source. Blueprint: `blueprints/design-system/assets.template.json`. Brand files live in `design-systems/<ds>/assets/`, which is never committed.
- **Templates:** each template in the harness is looked up in the portal, then the design system, then `core/templates/`.
- **Component guidelines:** for each component id, `core/components/<extends>` (the baseline it names), then the design system's, then the portal's `COMPONENT.md` are joined into one `.agents/skills/components/<id>.md` (later layer wins), linked to the stack reference with the same file stem. The `components` skill indexes them; AGENTS.md tells the AI that the guideline wins over reference code. `harness.json` lists `components_without_guidelines` and the build prints an `INFO:` line for them. A reference whose first lines say `stack-only` (e.g. an HTML stylesheet layer) is exempt from the per-stack parity check.
- **Color modes:** `tokens.json` is the default mode (`"$extensions": { "modes": { "default": "light" } }`); every other mode is `modes/<mode>.json` with only the colors that change (`color.*`, `brand.color.*`), merged design system → portal. All modes ship in **one** harness: the generated CSS has `:root` for the default and `.<mode>, [data-mode="<mode>"]` for each other mode (optionally following `prefers-color-scheme`), contrast is checked per mode, and AGENTS.md tells the AI to write pages once with tokens and switch the class on `<html>`. Two harnesses of one design system with the same portal and stack fail the build: a mode is never its own harness, portal or design system. A band tone (`brand.color.<tone>-*`, a dark hero on a light page) is a section, not a mode. See `core/token-contract.md`.
- **Text contrast:** every `<x>-foreground` color is checked on `<x>`, plus muted and error text on the page and card backgrounds and on each brand band tone (`brand.color.<g>-background`/`-card`); alpha colors are composited. Below 4.5:1 the build warns (`--strict` fails); all ratios go to `harness.json` (`contrast`).
- **Page templates:** the blueprint asks for a **Primary action** section (the one action, always visible and enabled in the first fold) and a **Width (desktop)** column per region, so no band ends as a lone narrow column.
- **UX topics:** each `core/ux/<topic>.md` is joined with the design system's and the portal's `ux/<topic>.md` (later layer wins; a layer may add new topics) into the `ux` skill: an index with "Read when" per topic plus one file per topic, so the AI only loads what applies. UX is about behavior (tasks, states, flows); look stays in DESIGN.md. Blueprint: `blueprints/ux/UX.template.md`.
- **Component references:** core stack, then design system, then portal; the most specific wins on the same file name.
- **Missing per-stack references:** if a reference (component or skeleton shell) exists for another stack but not for the harness stack, the build prints `WARN:`, records it in `dist/<id>/harness.json` (`warnings`) and adds a "Missing references for this stack" note to the skill, so the AI builds that piece from the spec instead of guessing. `--strict` turns warnings into errors.

Fixed reading order for the AI: **PRODUCT → DESIGN (+ portal rules) → craft + ux → stack → components → skeleton → template**.

## Creating things

```bash
# a new design system: fill BRIEF.md first (with a reference URL, run analysis/ too), then the rest from it
mkdir -p design-systems/acme && cp blueprints/design-system/* design-systems/acme/   # drop ".template" and fill {{...}}
# a new portal of a design system
mkdir -p design-systems/acme/portals/tech && cp blueprints/portal/* design-systems/acme/portals/tech/
# a portal skeleton (copy a starter from blueprints/skeleton/starters/topbar or sidebar-topbar)
mkdir -p design-systems/acme/portals/tech/skeletons/tech-shell/references/html-tailwind   # the shell is written only in HTML
cp blueprints/skeleton/SKELETON.template.md design-systems/acme/portals/tech/skeletons/tech-shell/SKELETON.md
# a new harness
cp blueprints/harness.template.json design-systems/acme/harnesses/acme-tech-react.json
# build (node scripts/build.mjs --list shows every harness); npm install once, for the self-contained shells
npm install
node scripts/build.mjs acme-tech-react
```

The build fails if any `{{...}}` field is left, if a required contract token is missing after the merge, if a token is outside the contract, if a template or skeleton cannot be found, if a skeleton has no shell for the stack (an HTML one, from which the React one is generated), or if a template asks for a skeleton the harness does not include.

## Analyzing a design system before building its harness

Follow [analysis/README.md](analysis/README.md): twelve steps, one page each in [analysis/steps/](analysis/steps/). Steps 1 to 7 study the brand from its live site, a code repository (an application or the design system itself) or both (find its references, scan the repository with a fixed reading budget, capture the rendered pages, find and map the tokens, interpret them) and end with `_extraction/REPORT.md`, a checklist of what was found, inferred or is missing. Steps 8 to 12 write the design system from it and build the harness. Scripts measure and fill everything they can; the agent only searches the web for references, answers the open decisions and writes the judgment fields, each with a fixed checklist. Every rule is in [analysis/RULES.md](analysis/RULES.md).

```bash
node analysis/scripts/new.mjs acme https://www.acme.com/ --pages=https://www.acme.com/products/ --name="Acme"
node analysis/scripts/discover.mjs acme   # references: framework, CSS tokens, Storybook, npm, brand guide; + web searches
node analysis/scripts/scan-repo.mjs acme  # with --repo=<folder> in the intake: the files worth reading, nothing more
node analysis/scripts/capture.mjs acme    # Playwright; or paste analysis/scripts/capture.js in a browser (manual path)
node analysis/scripts/analyze.mjs acme    # facts -> _extraction/analysis.md
node analysis/scripts/map.mjs acme        # token contract draft + decisions.json
#   step 6: the agent answers decisions.json (analysis/steps/06-interpret.md), then map.mjs again
node analysis/scripts/report.mjs acme     # the checklist -> _extraction/REPORT.md
node analysis/scripts/scaffold.mjs acme --stacks=react-shadcn-tailwind,html-tailwind
node analysis/scripts/check.mjs acme      # what is still missing before the build
```

`node analysis/scripts/check.mjs <ds> --compare=<other-ds>` measures an extraction against a hand-built design system; `node analysis/scripts/selftest.mjs` runs the pipeline on fixture sites.

## One design system, several stacks

A design system (and each portal) is written once; stacks are a separate axis. A harness is **design system + portal + stack**, so the same portal can produce several harnesses. Tokens, DESIGN.md, RULES.md, PRODUCT.md, skeleton specs and templates are shared; only the stack skill, the generated files and the `references/<stack>/` folders change.

Keep the references of each stack **structurally identical** (same regions, same items, same names) so a prototype in one stack looks like the product in another. Skeletons are the exception: they are written only in HTML and the build generates the React component.

Typical use: the product is built in a framework, but quick vibe-code prototypes use `html-tailwind`: plain `.html` files with Tailwind CSS v4 from a CDN (no build step), the real tokens mapped to the same Tailwind theme as `react-shadcn-tailwind` (`bg-primary`, `rounded-card`, `type-heading`, same spacing and breakpoints) and the standard header and footer. A prototype's layout classes paste into React unchanged; component classes (`btn`, `input`, `chip`...) map 1:1 to shadcn/ui components. It is for prototypes, not production.

### Plugging in a Material UI design system (e.g. "topperson")

1. `core/stacks/react-mui/`: `STACK.md` (closed MUI component list, `sx`/`styled` rules) and `generator.mjs` that turns the contract tokens into `design/theme.ts` (`createTheme` palette, typography, shape, spacing).
2. `design-systems/topperson/`: DESIGN.md + tokens.json in contract names, as usual.
3. References per stack: `references/react-mui/*.tsx` and `references/html-tailwind/*.html` for the key components, with the same structure.
4. Skeleton: `portals/<portal>/skeletons/<shell>/` with `SKELETON.md` and `references/html-tailwind/<shell>.html` (the build generates the React component from it).
5. Two harnesses: `topperson-<portal>-mui.json` (stack `react-mui`) for product code and `topperson-<portal>-html.json` (stack `html-tailwind`) for prototypes.

## Design systems

This repository ships **no design system**. `design-systems/` is where you add your own (see [Creating things](#creating-things) and [Creating a design system from a website](#creating-a-design-system-from-a-website)). The eval scenarios in `eval/scenarios/` point to an example harness id, `acme-store-react`; change it to a harness you have built.

## License

[MIT](LICENSE)
