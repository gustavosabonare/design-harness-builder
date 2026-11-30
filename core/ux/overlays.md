---
title: Overlays and interruptions
description: When to use dialogs, sheets, popovers, tooltips, toasts and banners, and how they behave.
read_when: Adding a modal, drawer, sheet, popover, tooltip, toast, banner or cookie/consent message.
---

# Overlays and interruptions

| Need | Use | Not |
|---|---|---|
| Decision that blocks the task (confirm, short form) | Dialog | A new page for 1-2 fields |
| Secondary task or filters while keeping context | Sheet / drawer | Dialog with long scroll |
| Extra options for one element | Popover / dropdown menu | Dialog |
| Short explanation of a term or icon | Tooltip (hover and focus) | Tooltip with actions or essential info |
| Result of a background action | Toast | Toast for errors that need action |
| Page- or account-level notice | Inline banner at the top of the content | Modal on page load |

- Do not interrupt on arrival: no modal on page load except legally required consent.
- One overlay at a time; never a dialog over a dialog.
- Scroll inside an overlay stays inside it: `overscroll-behavior: contain` on modals, sheets and drawers.
- Tooltips: delay the first one in a group (~500 ms); while one is open, its neighbors show instantly.
- Every overlay has a title, closes with Esc and a visible close control, traps focus while open and returns focus to the trigger.
- Dialogs fit the content; long content belongs in a page or a sheet. On mobile, large dialogs become full-height sheets.
- Destructive dialogs follow `actions` (name the object, verb buttons).
