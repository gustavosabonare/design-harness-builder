# Step 8: Scaffold

**Goal:** write the design system folder from the analysis, with every measured field already filled.
**Who:** script. **Tool:** `node analysis/scripts/scaffold.mjs`. **Output:** `design-systems/<ds>/`.

```bash
node analysis/scripts/scaffold.mjs acme --stacks=react-shadcn-tailwind,html-tailwind
```

Writes `tokens.json`, `ASSUMPTIONS.md`, `DESIGN.md`, `assets.json` (placeholder), `components/{button,card,form}/COMPONENT.md`
(measured anatomy and variants), `portals/<portal>/{PRODUCT,RULES}.md`, the shell `SKELETON.md` (measured regions and
navigation items), one `TEMPLATE.md` per captured page (rows from the measured bands) and one harness per stack. It
never replaces an existing file without `--force`.

## Done when

- The folder exists. What is left to write is listed by step 9.

Next: [step 9, check](09-check.md).
