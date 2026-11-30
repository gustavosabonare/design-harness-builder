---
title: Forms and input
description: Fields, labels, validation, errors, defaults, masks and submit behavior.
read_when: Building or changing any form, field, filter, search box or multi-step flow.
---

# Forms and input

## Ask less

- Every field must earn its place: if the answer is not used right now, do not ask now.
- Prefill what you know; use smart defaults (the most common choice, today's date, the user's region).
- One column. Related short fields may share a row (city / state, month / year).
- Long forms (> 7 fields) become steps with a visible progress ("Step 2 of 3") and a summary before the final submit.

## Fields

- Visible label above every field; placeholder is only an example, never the label.
- The right control for the data: radio for 2-5 visible options, select for more, switch only for instant on/off settings, checkbox for independent options and consent.
- Input type and masks for the locale: phone, document numbers, postal codes, currency, dates. Set `inputMode` / `autocomplete` so mobile keyboards and autofill help.
- Mark the minority: if most fields are required, mark the optional ones ("optional"), not the required ones.
- Helper text under the field for format or constraints, before the user fails, not only after.
- Placeholders show an example pattern and end with "…" ("name@company.com…"); never a second label.
- Never block paste. Accept any typing (spaces, dashes, dots in documents) and normalize it; trim values before validating.
- Work with password managers and one-time codes: right `autocomplete` tokens (`one-time-code`, `new-password`), paste allowed. Search and other non-auth fields must not trigger password managers.
- `spellCheck={false}` on emails, codes, usernames and document numbers.
- A checkbox or radio and its label are one hit area, with no dead zone between them.

## Validation and errors

- Validate on blur and on submit; never while the user is still typing the first time.
- The submit button is always enabled. On submit with errors: show every error, move focus to the first invalid field, keep what the user typed.
- Error text says what to do, next to the field: "Enter the 11 digits of your tax ID", not "Invalid field".
- Errors use text + icon, never color only. A summary at the top only for long forms.
- Enter submits a single-line form; in a textarea, Cmd/Ctrl+Enter submits.
- Warn before navigating away from a form with unsaved changes.
- Server errors keep the form filled and explain the next step (try again, contact, alternative).

## Submit

- Button label = the result ("Open account", "Save changes"), not "Submit" or "OK".
- While submitting: the button shows progress ("Sending…"), stays the same size and blocks double submit.
- Keep the button label while loading (spinner next to it); disable only after the request starts. Send an idempotency key so a retried submit is not processed twice.
- After success: say what happened and what comes next (email sent, next step); see `states`.
