# Step 3: Capture the site

**Goal:** record what the brand's pages actually render, at desktop and mobile widths.
**Who:** script (Playwright) or a person with a browser. **Tool:** `node analysis/scripts/capture.mjs`
(or `analysis/scripts/capture.js` pasted in a console).
**Output:** `_extraction/capture/<page>@<width>.json`, `_extraction/screenshots/` (both git-ignored).

## Automatic (recommended, no LLM cost)

Once per machine: `cd analysis && npm install && npx playwright install chromium`. Then

```bash
node analysis/scripts/capture.mjs acme
```

It opens each page at each viewport, waits until the text stops changing, scrolls to the end so lazy sections render,
runs `capture.js` and saves `capture/<page>@<width>.json` plus a first-fold and a full-page screenshot.

## A second color mode

When step 2 or 2b found a dark (or light) mode that follows the system preference, capture it too:

```bash
node analysis/scripts/capture.mjs acme --color-scheme=dark
```

It writes `capture-dark/` and `screenshots/*-dark-*.png`. These are evidence for step 10 (`modes/dark.json`); the
analysis (steps 4 to 6) runs on the default mode only. A mode switched by a toggle (a class set by a button) is not
reached this way: read its values from the CSS block that step 2 found.

## Manual (no install)

Open each page at the viewport width (DevTools device toolbar, or the Claude app's built-in browser), wait until the
page stops changing (late web components can take a few seconds), scroll to the bottom and back, wait again, paste the
whole of `analysis/scripts/capture.js` in the console and save the returned string as
`capture/<page-slug>@<width>.json` (the slug is in `intake.json`). In Chrome DevTools, `copy(<paste capture.js here>)`
puts the result in the clipboard. When an agent does this through a browser tool, the JSON passes through its context
(about 20 KB per capture), so capture the fewest pages that cover the components.

## What is recorded (and nothing else)

CSS custom properties (computed on `:root` and declared in readable stylesheets, `var()` resolved), font faces and
where they are served from, computed styles of text, buttons, fields and painted surfaces (identical styles counted
once), borders, radii, shadows, spacing, transitions, container widths, density, the header/navigation/footer outline
and the page bands. It never stores images or page HTML.

## Done when

- One capture per page × viewport in `capture/`.

Next: [step 4, find the tokens](04-analyze.md).
