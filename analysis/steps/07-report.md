# Step 7: Report

**Goal:** one checklist of everything the harness needs, saying for each item whether it was found, inferred or is
missing, with the evidence and the next action. It closes the analysis and is what the brand owner reviews.
**Who:** script. **Tool:** `node analysis/scripts/report.mjs`. **Output:** `_extraction/REPORT.md`, `report.json`.

```bash
node analysis/scripts/report.mjs acme
```

It works at any point (what is not done yet shows as missing), so re-run it after every step. It never edits anything.

## Format

Each line has a status, an id, the item, the evidence and the next action:

| Status | Meaning |
|---|---|
| ✅ found | Measured on the site or read from an official source; the evidence says where |
| 🟡 inferred | Derived by a rule, chosen in a decision, a default or low confidence: confirm it |
| ❌ missing | Not found anywhere; the next action says how to get it |
| ➖ n/a | Does not apply to this brand (e.g. the site has no shadows) |

The top of the report counts each status and names the items that **block** the next step (no capture, no token draft,
a blocking decision, a required token without a value).

## Sections and items

| Section | Items |
|---|---|
| Sources | S1 live site captured · S2 web searches run · S3 references reviewed · S4 code the brand ships · S5 official documents · S6 UI framework or platform · S7 brand brief |
| Tokens | T1 core colors · T2 status colors · T3 font families · T4 type scale · T5 radius · T6 spacing · T7 shadows · T8 layout · T9 motion · T10 brand-only colors · T11 text contrast · T12 color modes |
| Interpretation | I1 theme · I2 density · I3 fonts and licenses · I4 buttons · I5 cards · I6 form fields · I7 header and navigation · I8 footer · I9 page bands · I10 decisions answered · I11 interpretation written · I12 component list · I13 page templates · I14 known gaps |
| Brand rules a page cannot show | R1 logo files · R2 tone of voice · R3 imagery and iconography · R4 color usage rules · R5 legal and accessibility constraints |

A token group is ✅ when every token in it was observed or derived with medium or high confidence, 🟡 when any token is
an assumption, a decision or low confidence (the line names them), ❌ when a required token is missing or waits for a
decision. An R item is ✅ when a reference marked `used` gives it (`use` in `sources.json`) or the matching section of
`BRIEF.md` is filled.

## Do

1. Read `REPORT.md`. Clear every **blocking** item before step 8.
2. For each 🟡 and ❌ line, do the next action if you can (re-capture, a search, a decision). What only the brand owner
   can answer (logo files, voice, legal) becomes a question for them; until then it stays an assumption.
3. Re-run the report.

## Done when

- Nothing blocks the scaffold. The 🟡 and ❌ lines left are known and accepted: they become `{{...}}` fields or rows in
  `ASSUMPTIONS.md`.

Next: [step 8, scaffold](08-scaffold.md).
