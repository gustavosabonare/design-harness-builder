# core/ (shared by every design system)

Everything here is **generic**. Nothing in this folder names a design system, portal or product.

Blueprints (the `*.template.*` files with `{{...}}` fields) live in `/blueprints`, outside core: see `blueprints/README.md`.

## What is here

| Path | Becomes |
|---|---|
| `token-contract.md` + `token-contract.json` | The rule every merged token set must follow |
| `craft/*.md` | Copied as-is into every harness (already final content) |
| `stacks/<stack>/` | Stack skill and token-to-code generator, shared by every design system (`react-shadcn-tailwind`, `html-tailwind`) |
| `skeletons/<id>/` | Generic page shells (`topbar`, `sidebar-topbar`): SKELETON.md + `references/<stack>/` shell component |
| `components/<id>/COMPONENT.md` | Baseline guidelines (`button`, `form`, `card`). A design system or portal guideline `extends` one; the build joins core → DS → portal into the `components` skill |
| `templates/` | Page templates that truly work with any design system |
| `output/AGENTS.template.md`, `output/bridges/*` | `dist/<id>/AGENTS.md` and one-line files for Claude Code, Cursor and Gemini CLI |

## Rules

1. **Short DESIGN.md.** Target ~150 lines max including the portal rules. Component detail goes into the stack skill, loaded on demand.
2. **`tokens.json` is the single source of values.** DESIGN.md and RULES.md describe intent and usage, they do not repeat hex codes. The build generates the DESIGN.md token frontmatter and the CSS from the merged tokens.
3. **Token names come from the contract, not the brand.** Every design system has `color.primary`, never `color.acmeBlack`. Brand-only values go under `brand.*`.
4. **A portal only declares differences.** Its `tokens.json` and `RULES.md` list what changes; everything else comes from the design system.
5. **A page template only describes what deviates from the default.** The rest comes from DESIGN + craft.
6. **A page template only describes the content slot.** Header, navigation, sidebar and footer belong to the skeleton.
7. **A component guideline is stack-agnostic.** It says purpose, variants, states, content and accessibility; code lives in `references/<stack>/` with the same file stem.
8. **Every value not confirmed by the brand is marked as an assumption** in `ASSUMPTIONS.md`.
