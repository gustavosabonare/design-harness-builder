---
title: Feedback and states
description: Loading, empty, error, success, partial and offline states, and how to give feedback after an action.
read_when: Building anything that loads data, saves data or can be empty: lists, tables, dashboards, search, forms, async buttons.
---

# Feedback and states

Every view that depends on data has **five states**. Design all of them, not only the happy one.

| State | What to show |
|---|---|
| Loading | Skeletons in the shape of the real content for content areas (no layout jump); a spinner only for small inline actions. After ~10 s, say it is taking longer. |
| Empty (first use) | Why it is empty + the action that fills it ("You have no investments yet. Start with $100"). An illustration is optional, the action is not. |
| Empty (no results) | Echo the query or filters, suggest how to widen them, offer a reset. |
| Error | What failed in plain words, whether data was lost, and a retry or alternative. Keep the rest of the page working; fail locally, not the whole screen. |
| Sparse and dense | One item and a thousand items both look intentional: no lonely card stretched full width, no overflowing table. |
| Partial / stale | Show what you have, mark what is missing or old ("Updated 5 min ago"). |

## Feedback after an action

- Do not flash loaders: show a spinner or skeleton only after ~150-300 ms, and once shown keep it for at least ~300-500 ms.
- Skeletons mirror the final layout exactly (same sizes and positions), so nothing jumps when data arrives.
- Optimistic UI for safe, frequent actions (like, toggle, reorder): update at once, reconcile with the server, roll back with a message or offer Undo on failure.
- Announce async results to screen readers: polite `aria-live` region for toasts and inline validation.
- No dead ends: every state, including errors and "not found", offers a next step or a way back.
- Respond in under 100 ms (pressed state, spinner on the button); finish or show progress.
- Success: inline confirmation near where the user acted, or a toast for background results. Toasts are for "done", not for errors that need action.
- Prefer undo over "Are you sure?" for reversible actions (see `actions`).
- Never fail silently. Never show raw error codes or stack traces; log them, show a human sentence and a reference code if support needs it.

## Time and freshness

- Real-time or financial data shows its time ("Quote at 2:32 PM") and refreshes visibly.
- Long jobs (exports, imports, transfers) show steps or an estimate and keep working if the user leaves the page.
