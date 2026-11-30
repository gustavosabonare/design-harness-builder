# Step 2: Discover references

**Goal:** find every place the brand's design system can be read from besides the pages themselves, and rank them, so
later steps take values from the most reliable source and rules from official documents.
**Who:** script, then the agent (or a person). **Tool:** `node analysis/scripts/discover.mjs`, then web searches.
**Output:** `_extraction/sources.json` (edit this one), `_extraction/sources.md` (readable copy).

## A. Run the script

```bash
node analysis/scripts/discover.mjs acme            # --offline, --no-npm, --no-probe skip the network parts
```

It reads the intake pages and their stylesheets (no browser needed) and records:

| What | How |
|---|---|
| UI framework and platform | Fingerprints in the CSS and markup: Tailwind, Bootstrap, MUI, Material 3, Chakra, Ant, Radix, Carbon, Spectrum, Polaris, Fluent, Vuetify...; Next.js, Nuxt, WordPress, AEM, VTEX, own web components |
| CSS variables | How many, and the prefixes used often (e.g. `--acme-color-`): a brand-prefixed set is the brand's own token layer |
| Color modes | Blocks that re-declare CSS variables under `.dark`, `[data-theme=...]`, `[data-mode=...]` or `@media (prefers-color-scheme: dark)`: the site has more than one color mode |
| Fonts | Font services (Google Fonts, Adobe Fonts, fonts.com...) and `@font-face` families: the first hint of licensing |
| Links on the pages | Links whose text or address says design system, styleguide, Storybook, Figma, brand guide, press kit, logo, GitHub or npm |
| Well-known places | `/design-system`, `/styleguide`, `/storybook`, `/brand`, `/press`... and `design.`, `storybook.`, `brand.` subdomains |
| npm | Packages whose name or scope carries the brand name and look like tokens, themes or components |

Each reference gets a **trust** level (A code the brand ships, B official document, B? looks official, C hint; see
[the table in the README](../README.md#which-source-wins)) and `status: todo`. The script also writes the list of
**web searches** still to run.

## B. Run the web searches (agent)

For each entry in `web_searches` with `status: todo`:

1. Run the query with your web search tool. Look at the first page of results only.
2. Add each result that belongs to **this brand** to `references`: `kind` (design-system, storybook, figma,
   brand-guide, press-kit, code, article), `url`, `title`, `how_found: "web search: <query>"`, `trust` (A, B or C as
   above; a Figma Community file is B only when the brand's own account published it), `status: "todo"`.
3. Put the result URLs in the search's `results` and set its `status` to `done` (or `nothing found`).

## C. Review each reference (agent)

Open each reference with `status: todo` and set:

- `status`: `used` (it has something the site does not show, or confirms a value), `checked-not-useful`,
  `unreachable` (sign-in, 404) or `not-official`.
- `use`: what it gives, any of `tokens`, `components`, `rules`, `assets`, `voice`.
- `notes`: one line on what you found (e.g. "token package v4: color, space, radius; names match the CSS variables").

Do not download or install packages, and do not copy logos or documents into the repository. Note what a source says
and where; values still come from the captures (step 3) unless the site does not show them.

Re-running `discover.mjs` keeps every field you wrote.

## Do not

- Do not read another folder in `design-systems/` "for reference", even for a sister brand.
- Do not treat a C source as evidence of a value.

## Done when

- No web search and no reference is left with `status: todo` (`report.mjs` lists the ones left).

Next: [step 2b, scan a code repository](02b-repository.md) if the intake has one, else [step 3, capture](03-capture.md).
