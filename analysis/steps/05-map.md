# Step 5: Map to the token contract

**Goal:** give every token of `core/token-contract.json` a value, an origin and evidence; turn what a rule cannot decide
into a question.
**Who:** script. **Tool:** `node analysis/scripts/map.mjs`.
**Output:** `_extraction/tokens.draft.json`, `mapping.json`, `decisions.json`, `decisions.md`, `ASSUMPTIONS.draft.md`.

```bash
node analysis/scripts/map.mjs acme
```

Each token gets an **origin** (observed, derived, adjusted, decision, assumption), a **confidence** (high, medium, low)
and its **evidence** in `mapping.json`. What a rule cannot decide becomes a decision in `decisions.json`, with options
and a default. A decision with no default (for example a proprietary font) is **blocking**: the token gets a
`{{DECISION_<id>}}` placeholder and the build fails until it is answered.

The rules are in [RULES.md](../RULES.md) (section "map.mjs").

## Done when

- The script ran and the decisions are listed in `decisions.md`. Answering them is step 6.

Next: [step 6, interpret](06-interpret.md).
