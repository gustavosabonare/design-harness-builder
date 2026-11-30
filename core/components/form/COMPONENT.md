---
name: form
description: Any form or field group (lead capture, sign-up, filters with submit, settings). Read it before building fields, validation or a submit button.
---

<!-- Core baseline: brand-agnostic. A design system or portal adds its look in its own form or in a component that `extends: form`. -->

# Component: Form

## Use it for

Collecting data the user types or picks, ending in one submit action.

**Do not use it for:** instant filters (apply on change, no submit), single search boxes (use the shell's search).

## Anatomy

Title (optional) → fields (label, control, help or error text) → submit button → legal note (optional).

## Fields

- Every field has a visible `label` (placeholders are examples, never the label).
- Ask only for what this step needs; say why if it is sensitive (e.g. a national ID number).
- Right input type and `autocomplete` (`name`, `email`, `tel`), `inputmode="numeric"` for digits; mask formatted numbers (ID numbers, phone) as the user types.

## Validation

| Moment | Behavior |
|---|---|
| While typing | No errors yet; only masks |
| On blur | Validate that field; show the error under it |
| On submit | Validate all; focus the first invalid field; keep what the user typed |

- **The submit button stays enabled.** Disabling it until valid hides why nothing happens and makes the page's main action look broken.
- Errors in text, specific and actionable ("Enter all 11 digits of your ID number"), tied with `aria-describedby`, field marked `aria-invalid`. Color alone never signals an error.

## States

Submitting: button shows progress and ignores repeat clicks. Success: say what happens next. Server error: message above the submit, data kept.

## Accessibility

Labels associated with `for`/`id`; required fields marked in text; the error summary or first invalid field receives focus on submit.

## Do / Don't

- Do: one column, logical order, submit at the end with a specific verb.
- Don't: disabled submit, errors only in red, clearing fields after an error.
