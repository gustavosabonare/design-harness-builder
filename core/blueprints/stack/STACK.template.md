---
name: stack-{{STACK_ID}}
description: How to implement pages and components in {{STACK_NAME}} using the harness tokens and components. Always use it when writing or changing UI code.
---

<!-- MODEL: becomes the stack skill. Never names a brand: talks about tokens by their contract name.
     May have an `references/` folder with supporting code loaded only when needed,
     and a `generator.mjs` that turns tokens into stack files (e.g. CSS, a theme file).
     Name components generically in the table (Button, Sheet, Accordion...) so stack-neutral templates map to them.
     Design systems add their own examples in design-systems/<ds>/references/<stack-id>/. -->

# Stack: {{STACK_NAME}}

## Project prerequisites

{{PREREQUISITES}} <!-- MODEL: versions, setup commands, files that must exist -->

## Where the tokens go

{{HOW_TOKENS_BECOME_CODE}} <!-- MODEL: generated file, where to import it, token → class/variable table -->

## Components

<!-- MODEL: CLOSED list of what to use for each need. The AI recreates nothing on this list. -->
| Need | Use | Do not use |
|---|---|---|
| {{NEED}} | {{COMPONENT}} | {{FORBIDDEN_ALTERNATIVE}} |

## Brand variants

{{HOW_TO_APPLY_VARIANTS}} <!-- MODEL: how the stack exposes variations (e.g. cva) without hardcoding a brand -->

## Code patterns

- {{PATTERN_1}}
- {{PATTERN_2}}

## Forbidden

- {{FORBIDDEN_1}}
- {{FORBIDDEN_2}}

## Verification

{{VERIFICATION_COMMANDS}} <!-- MODEL: lint, typecheck, build, grep for forbidden colors -->
