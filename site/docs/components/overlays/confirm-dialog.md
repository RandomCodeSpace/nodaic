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

## Put it beside the control

Give `anchor`, the control that asked. The question is then a small panel at this control, and the page stays bright. Your
code opens it with `open`. If the control is in a dialog, the question stays inside of this dialog. If the user cannot see
the control, the question is in the middle of the window. While the question is open, the control looks pressed. On a phone, it is always at the bottom, near the thumb.

[A question beside its button](../../../examples/confirm-dialog/beside.tsx)

`extraAction` is one more answer, as a quiet button at the start of the row, with an `icon` if you want. It also closes
the dialog.

## Ask for more

`children` are below the description. Keep the action `disabled` until the user gave what you need.

[Write the name first](../../../examples/confirm-dialog/name.tsx)

## Start safely

The focus starts on the button that cancels. Set its text with `cancelLabel`. For an action that is safe, such as a
restart, `initialFocus="confirm"` puts the focus on the action. With `variant="danger"`, this is not possible. In the middle of the window, a press
outside does nothing. Beside its control, a press outside cancels the question.
To know which answer the user gave, or to move the focus, see [Open and close](open-and-close.md).

## Properties

The other attributes go to the window.

[ConfirmDialogProps](../../../../packages/ui/src/components/confirm-dialog.tsx#ConfirmDialogProps)
