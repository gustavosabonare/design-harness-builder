---
title: Actions, confirmation and error prevention
description: Primary and secondary actions, destructive and irreversible actions, confirmation, undo and preventing mistakes.
read_when: Placing buttons or menus of actions, or building anything that deletes, sends, pays, submits or changes settings.
---

# Actions, confirmation and error prevention

## Placing actions

- Primary action: one per region, the most visible, where the eye ends (after the content it acts on).
- Secondary next to it, quieter; destructive actions are never the default or the most prominent button.
- Keep action order consistent in the whole product (e.g. primary on the right in dialogs, on the left in page bodies; pick one per harness and keep it).
- Actions that affect one item live with the item (row menu, card); bulk actions appear when items are selected.

## Preventing mistakes

- Constrain input instead of reporting errors later: pickers, masks, limits shown before typing ("Minimum $100").
- Show the consequence before the action: amount, fees, date, who receives, what will be deleted.
- Disable an action only when it can never be used in this context, and say why (tooltip or helper text). Never disable a submit to hide validation.

## Confirmation and undo

| Action | Pattern |
|---|---|
| Reversible (archive, hide, remove from list) | Do it, then offer **Undo** for a few seconds |
| Irreversible but small (delete a draft) | Confirm in place or with a short dialog naming the item |
| Irreversible and important (pay, transfer, delete account, send to others) | Review screen with every detail, explicit confirm button naming the action ("Confirm transfer of $500.00"), then a receipt |

- Confirmation dialogs name the object and the consequence; buttons repeat the verb ("Delete wallet" / "Cancel"), never "Yes / No".
- After an important action: a receipt or confirmation screen with what happened, a reference and what happens next.
