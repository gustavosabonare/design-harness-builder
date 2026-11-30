# Step 2b: Scan a code repository (when you have one)

**Goal:** read what a brand's code says about its design system (tokens, theme, components, shell, assets, written
rules) from **a small, fixed set of files**, without wandering through the repository.
**When:** the brand gives you the repository of an application that uses the design system, or the repository of the
design system itself. With or without a live site: do this step in addition to step 2 when you have both.
**Who:** script, then the agent. **Tool:** `node analysis/scripts/scan-repo.mjs`.
**Output:** `_extraction/repo.json` (edit the budget statuses here), `repo.md`, and `repo-findings.md` (the agent writes it).

## A. Point the intake at the repository

```bash
git clone --depth 1 <repository url> ../acme-web          # a remote one: clone it outside this repository
node analysis/scripts/new.mjs acme https://www.acme.com/ --repo=../acme-web   # site + repository
node analysis/scripts/new.mjs acme --repo=../acme-ds --name="Acme"            # repository only
```

In a monorepo, point `--repo` at the package that holds the design system or the application (e.g.
`../acme/packages/tokens`), not the whole monorepo, when you know it.

## B. Run the scan

```bash
node analysis/scripts/scan-repo.mjs acme      # --budget=25 --max-depth=8 --max-files=30000
```

It never runs, installs or edits anything in the repository. It skips dependencies, build output, caches, tests,
snapshots, lockfiles, minified and generated folders, and says what it skipped. It then:

1. Tells the **kind** of repository (design system or application) and the **stack** (React, Vue, Tailwind, MUI,
   Style Dictionary, Storybook...), from `package.json` files and the folder layout.
2. Finds **candidates** in nine categories: tokens, theme, global styles, fonts, key components (button, field,
   select, card, checkbox, dialog, badge), shell (header, footer, layout, root layout), stories, docs with rules, logo.
3. Picks the **reading budget**: at most 25 files, in a fixed order (tokens, theme, styles, fonts, components, shell,
   stories, docs, logo), with a cap per category (8 token files, 3 theme, 2 styles, 2 fonts, 1 file per component kind,
   3 shell, 2 stories, 3 docs, 1 logo).
4. Detects **color modes**: CSS blocks under `.dark`, `[data-theme=...]`, `prefers-color-scheme`, and token or theme files
   named after a mode (`tokens/dark.json`, `themes/light.ts`). Read the mode files like token files.
5. Lists the categories where it found nothing, and how to see the repository rendered (its `dev` or `storybook`
   script).

Read `repo.md`. If the kind is wrong or a limit was hit, re-run on the right sub-folder.

## C. Read the budget (agent)

Read the files of the budget **in order**, and only those. For each one, set `status` in `repo.json` (`read`,
`not-useful`) and a one-line `notes`.

| Category | Take from it | Leave alone |
|---|---|---|
| tokens | Every token name and value: colors, fonts, sizes, weights, line heights, radius, spacing, shadows, motion, breakpoints. Which tokens are primitives (palette) and which are semantic (roles). | Build scripts, transforms, platform outputs (iOS, Android) |
| theme | The theme values (Tailwind `theme.extend`, `@theme`, `createTheme`) and the names they give to roles | Plugin code, helpers |
| styles | Body font, base colors, focus style, resets that change the look | Vendor resets copied as is |
| fonts | Families, weights, where the files come from (self-hosted, Google Fonts, licensed service) | The font files themselves |
| components | Variants, sizes and states as declared (props, `cva`/`variants`, class maps, styled variants), and which tokens they use | Event handlers, data fetching, internal hooks, tests |
| shell | Regions (header, navigation, footer, sidebar), navigation items, sticky or fixed behavior | Routing, auth, analytics |
| stories | The variants and states shown, and the args that create them | Story decorators that only mock data |
| docs | Written rules: usage, do/don't, voice, accessibility, logo use | Setup and contributing instructions |
| logo | That it exists and where | The file: never copy it into this repository |

### Stay shallow

- **One hop at most.** Open a file outside the budget only when a budget file imports a value from it that you need
  (e.g. `button.tsx` imports its colors from `tokens/colors.ts`). Add it to the budget with `"added": true` and a
  `why`. At most 5 added files; if you need more, write the gap down instead.
- **Big files:** a file over 200 KB (the budget says "first 200 lines only") is read only at the top; a token file
  that big is usually generated output, so look for its source instead (the token build config names it).
- **Generated files** (a header that says generated or do not edit): read the source they come from if it is in the
  repository; otherwise read them like any other token file.
- **Do not** run the repository's scripts, install its dependencies, read its git history, follow links to other
  repositories, or open files in `node_modules`, `dist` or tests.
- **Stop** when every budget file has a status. A category with no file in the budget stays "not found": do not
  search for it by hand.

## D. Write `_extraction/repo-findings.md` (agent)

Use exactly these sections. Under 120 lines. Quote the file for every fact.

```markdown
# Repository findings: <brand>

## Tokens
| Name in the repository | Value | Kind (primitive / semantic) | Likely contract role | Mode | File |
|---|---|---|---|---|---|
<only semantic tokens and the primitives they point to; at most 40 rows. "Likely contract role" uses core/token-contract.md names, or "-". "Mode": default, or the mode name when the value only applies there (dark...)>

## Components
| Component | Variants | Sizes | States | File |
|---|---|---|---|---|

## Shell
<regions, navigation items, sticky/fixed behavior; file>

## Assets
<fonts (family, weights, source, license hint), icon library, logo file location>

## Rules
<written rules from docs, one line each with the file; "none found" when there are none>

## Not found
<categories with no file, and facts the budget files did not answer>
```

## How the repository is used later

- **Values:** the rendered result still wins. When the repository is an application or has a Storybook, render it
  locally (`repo.md`, "To see it rendered", only with the brand owner's ok), add the localhost URLs to `intake.json`
  `pages` and capture them in step 3 like a site. When there is a live site too, capture the site; the repository
  then confirms names and fills what the site does not show.
- **Decisions (step 6):** `repo-findings.md` settles decisions the measurements leave open: the real name of a
  secondary color, a status color never shown on the pages, a font the site loads from a licensed service. Quote it
  in the decision's `note`.
- **Names:** components and variants named in the repository are used for the component guidelines (step 10), so the
  harness speaks the brand's own vocabulary.
- **Report (step 7):** items S8 (scanned), S9 (budget read) and S10 (findings written).

## Done when

- Every budget file has a status, and `repo-findings.md` has all six sections.

Next: [step 3, capture](03-capture.md).
