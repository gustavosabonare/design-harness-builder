# blueprints/ (templates to fill)

Not part of `core/`: core holds the finished shared content that goes into every harness; these files are the empty
forms that design systems, portals, stacks, skeletons, templates and harnesses are written from. Nothing here is shipped.

## Conventions

- `{{FIELD}}`: required field. The build script fails if any is left.
- `<!-- MODEL: ... -->`: instruction for whoever fills it in. Can be deleted after filling (the script strips it from the output).
- `<!-- OPTIONAL -->`: section that can be deleted entirely if it does not apply.
- `*.template.*` files are blueprints. The filled version drops `.template` from the name.
- Filled files start with `<!-- FILL: from blueprints/... -->` so it is clear which blueprint they came from.

## What is here

| Blueprint | Becomes |
|---|---|
| `design-system/BRIEF.template.md` | `design-systems/<ds>/BRIEF.md`: the brand brief (input; the build warns while required sections are unfilled) |
| `design-system/DESIGN.template.md` | `design-systems/<ds>/DESIGN.md` |
| `design-system/tokens.template.json` | `design-systems/<ds>/tokens.json` |
| `design-system/ASSUMPTIONS.template.md` | Where each value came from and what is a guess |
| `design-system/assets.template.json` | `design-systems/<ds>/assets.json` (logo, fonts, icon library) |
| `portal/PRODUCT.template.md` | `design-systems/<ds>/portals/<portal>/PRODUCT.md` |
| `portal/RULES.template.md` | `.../portals/<portal>/RULES.md` (only what changes vs DESIGN.md) |
| `portal/tokens.template.json` | `.../portals/<portal>/tokens.json` (only overrides) |
| `stack/STACK.template.md` | `core/stacks/<stack>/STACK.md` (stack usage skill) |
| `page-template/TEMPLATE.template.md` | `TEMPLATE.md` in a portal, a design system or `core/templates/` |
| `skeleton/SKELETON.template.md` | `SKELETON.md` of a page shell in a portal or a design system |
| `skeleton/starters/<id>/` | Filled, generic example shells (`topbar`, `sidebar-topbar`), written only in HTML like every shell: copy one into a portal or design system and replace the `[BRACKETED]` items |
| `component/COMPONENT.template.md` | `components/<id>/COMPONENT.md` in core, a design system or a portal (stack-agnostic component guideline) |
| `harness.template.json` | `design-systems/<ds>/harnesses/<id>.json` |
| `ux/UX.template.md` | `ux/<topic>.md` in a design system or a portal (only the differences from the core topic) |
