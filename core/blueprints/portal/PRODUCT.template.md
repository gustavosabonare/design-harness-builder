---
name: {{PRODUCT_NAME}}
design_system: {{DESIGN_SYSTEM_ID}}
portal: {{PORTAL_ID}}
---

<!-- MODEL: PRODUCT.md says WHO it is for and WHAT it is for. It never talks about color or font (that is DESIGN.md).
     Target: ~60 lines max. -->

# {{PRODUCT_NAME}}

## What it is

{{DESCRIPTION_IN_2_SENTENCES}}

## Who uses it

| Audience | What they want to do | Context (device, frequency) |
|---|---|---|
| {{AUDIENCE_1}} | {{TASK_1}} | {{CONTEXT_1}} |

## What every page must solve

1. {{GOAL_1}}
2. {{GOAL_2}}

## UI tone of voice

- Language and region: {{LOCALE}} <!-- e.g. en-US, currency USD, date MM/DD/YYYY -->
- Tone: {{TONE}}
- CTAs: {{CTA_RULE}} <!-- e.g. imperative verb, up to 3 words -->
- Never write: {{BANNED_PHRASES}}

## Sample content

<!-- MODEL: realistic data for the AI to use instead of "Lorem ipsum" and "Product 1". -->
{{SAMPLE_CONTENT}}

## Constraints

- {{CONSTRAINT_1}} <!-- e.g. legal, minimum accessibility, browsers, performance -->
