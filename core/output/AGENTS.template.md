# Design harness: {{CASE_NAME}}

<!-- MODEL: filled by the build script. Keep it short (< 150 lines):
     it is an index, the content lives in the files and skills. -->

This project uses a design harness. **Before creating or changing any screen, read the files below in this order.** Do not skip steps and do not invent styles outside them.

{{STATUS_NOTICE}}

## Reading order

1. `PRODUCT.md`: who it is for and what the page must solve.
2. `DESIGN.md`: identity of the **{{BRAND_NAME}}** design system, plus the **{{PORTAL_NAME}}** portal rules at the end (intent and rules; values in `design/tokens.json`).
3. `design/craft/anti-ai-slop.md` and `design/craft/accessibility.md`: universal rules.
   Skill `ux`: universal UX rules by topic (forms, states, navigation, data…). Read its index and the topics that apply; read `hierarchy` first when building something no template or guideline covers.
4. Skill `stack-{{STACK_ID}}`: how to implement in {{STACK_NAME}}.
   Skill `assets`: the logo, fonts and icon library to use (and what never to use).
5. Skill `components`: the guideline of every component you use or build (purpose, variants, states, content, accessibility). The guideline wins over reference code.
{{SKELETON_STEP}}
7. The skill for the page template being built (list below), if any.

On conflict: **PRODUCT > DESIGN > skeleton > template > component guideline > stack > craft**. An explicit user request beats all of them.

## Available skills

{{SKILL_LIST}}

## Rules that must not fail

- Harness tokens only. No color, size or radius outside them.
- Logo, fonts and icons only from the `assets` skill. Never fetch, trace or invent brand assets.
- Use the components listed in the stack skill. Do not recreate components.
- Before using or building a component, read its guideline in the `components` skill. Follow it even when reference code seems to do otherwise.
{{SKELETON_RULE}}
{{MODES_RULE}}
- Every view that loads or saves data has its loading, empty and error states (skill `ux`, topic `states`).
- Run the `review-page` skill before saying you are done.

## Harness files

| File | Purpose |
|---|---|
| `PRODUCT.md` | Product and audience |
| `DESIGN.md` | Brand |
| `design/tokens.json` | Values (single source) |
| `design/assets/` | Brand files (logo, fonts, icons) listed in the `assets` skill, when the design system ships them |
{{STACK_FILES}}
| `.agents/skills/` | Skills (stack, components, skeletons, templates, review) |
| `harness.json` | Versions used in the build. Do not edit: rebuild. |
