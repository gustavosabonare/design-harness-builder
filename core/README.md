# core/ (shared by every design system)

Everything here is **generic**. Nothing in this folder names a design system, portal or product.

Conventions used in the blueprints:

- `{{FIELD}}`: required field. The build script fails if any is left.
- `<!-- MODEL: ... -->`: instruction for whoever fills it in. Can be deleted after filling (the script strips it from the output).
- `<!-- OPTIONAL -->`: section that can be deleted entirely if it does not apply.
- `*.template.*` files are blueprints. The filled version drops `.template` from the name.
- Filled files start with `<!-- FILL: from core/blueprints/... -->` so it is clear which blueprint they came from.

## What is here

| Path | Becomes |
|---|---|
| `token-contract.md` + `token-contract.json` | The rule every merged token set must follow |
| `blueprints/design-system/BRIEF.template.md` | `design-systems/<ds>/BRIEF.md`: the brand brief (input; the build warns while required sections are unfilled) |
| `blueprints/design-system/DESIGN.template.md` | `design-systems/<ds>/DESIGN.md` |
| `blueprints/design-system/tokens.template.json` | `design-systems/<ds>/tokens.json` |
| `blueprints/design-system/ASSUMPTIONS.template.md` | Where each value came from and what is a guess |
| `blueprints/portal/PRODUCT.template.md` | `design-systems/<ds>/portals/<portal>/PRODUCT.md` |
| `blueprints/portal/RULES.template.md` | `.../portals/<portal>/RULES.md` (only what changes vs DESIGN.md) |
| `blueprints/portal/tokens.template.json` | `.../portals/<portal>/tokens.json` (only overrides) |
| `blueprints/stack/STACK.template.md` | `core/stacks/<stack>/STACK.md` (stack usage skill) |
| `blueprints/page-template/TEMPLATE.template.md` | `TEMPLATE.md` in a portal, a design system or `core/templates/` |
| `blueprints/skeleton/SKELETON.template.md` | `SKELETON.md` of a page shell in a portal, a design system or `core/skeletons/` |
| `blueprints/component/COMPONENT.template.md` | `components/<id>/COMPONENT.md` in core, a design system or a portal (stack-agnostic component guideline) |
| `blueprints/harness.template.json` | `design-systems/<ds>/harnesses/<id>.json` |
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
