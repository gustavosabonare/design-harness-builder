# Step 9: Check

**Goal:** list what still blocks the build, and prove that every token can be traced back to the analysis.
**Who:** script. **Tool:** `node analysis/scripts/check.mjs`. **Output:** a to-do list on the console (exit 1 while
something blocks the build).

```bash
node analysis/scripts/check.mjs acme
```

It lists open decisions, every `{{...}}` field by file, missing skeleton shells and component references per stack. It
also traces each token in `tokens.json` back to `mapping.json` and flags any value changed by hand without a matching
row in `ASSUMPTIONS.md`.

## Done when

- The list is the input of step 10. Re-run it after step 10 until it says "Nothing blocks the build".

Next: [step 10, write the judgment fields](10-judgment.md).
