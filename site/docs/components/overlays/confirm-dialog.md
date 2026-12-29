---
title: Confirm dialog
description: One question before an action that is hard to undo.
order: 753
---

[Delete a run](../../../examples/confirm-dialog/basic.tsx)

Write the question in `title` and what happens in `description`. Use the verb of the question as
`confirmLabel`. If the user can undo the action, do not ask. Show a [Toast](../feedback/toast.md) with an
undo button.

## Wait for the action

If `onConfirm` returns a promise, the dialog waits and keeps both buttons off. If the promise fails, the
dialog stays open and shows `errorText`. If you control `open` and keep the dialog open after a success, the
buttons work again.

[An action that fails](../../../examples/confirm-dialog/fail.tsx)

## Start safely

The focus starts on the button that cancels. A press outside does not close the dialog.
To know which answer the user gave, or to move the focus, see [Open and close](open-and-close.md).

## Properties

The other attributes go to the window.

[ConfirmDialogProps](../../../../packages/ui/src/components/confirm-dialog.tsx#ConfirmDialogProps)
