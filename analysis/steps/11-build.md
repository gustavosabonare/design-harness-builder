# Step 11: Build the harness

**Goal:** turn the design system into a harness and fix every warning.
**Who:** script. **Tool:** `node scripts/build.mjs`. **Output:** `dist/<harness>/` (not versioned).

```bash
node scripts/build.mjs acme-institutional-react --strict
```

Fix every warning (contrast, missing references, `[BRACKETED]` shell items). Then render one page with the harness
(see `test/`).

## Done when

- The `--strict` build passes and one page rendered with the harness looks like the brand.

Next (optional): [step 12, eval](12-eval.md).
