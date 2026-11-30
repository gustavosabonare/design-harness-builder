# core/ux

Universal UX recommendations, one file per topic. Brand-free: they talk about tasks, states and behavior, never about color or font (that is DESIGN.md).

- The build joins each topic in layers: `core/ux/<topic>.md` → `design-systems/<ds>/ux/<topic>.md` → `portals/<portal>/ux/<topic>.md` (the later layer wins on conflict) and ships them as the `ux` skill: an index plus one file per topic. The AI reads only the topics that apply to what it is building.
- A design system or portal adds a topic by creating a new `<topic>.md`, or changes a core topic by creating a file with the same name that holds **only the differences** (blueprint: `core/blueprints/ux/UX.template.md`).
- Frontmatter: `title`, `description` (what it covers) and `read_when` (when the AI must read it). Keep each topic under ~60 lines: rules the AI can act on, not theory.
- Stack-specific techniques (e.g. React hydration, controlled vs uncontrolled inputs) live in the stack skill, not here.
- Several checkable rules are verified automatically by the eval (`eval/lib/checks.mjs`, "UX" score line).

## Credits

Many interaction, form, state, motion and performance rules are paraphrased from the [Vercel Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines) (MIT License). Topic structure and the task-level rules (hierarchy, confirmation tiers, honest numbers) are ours.
