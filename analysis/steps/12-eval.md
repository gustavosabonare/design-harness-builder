# Step 12: Eval (optional)

**Goal:** measure whether the harness makes generated pages better than no harness.
**Who:** script + agent. **Tool:** the `eval/` suite.

Add one scenario in `eval/scenarios/` and run the suite once with Claude Code only (about US$1.5 per run; stop early
if the first run already shows the problem). See `eval/README.md`.

## Done when

- One run scored with vs without the harness, and the gaps it shows are fixed in the design system or recorded.
