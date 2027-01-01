---
title: Field
description: Gives a control its label, its hint and its error.
order: 200
---

[A field with a hint](../../../examples/field/basic.tsx)

Put each form control that has no label of its own in a `Field`. For controls that belong together, for
example an address, use a [Fieldset](fieldset.md). A [Checkbox](checkbox.md) and a [Switch](switch.md)
have their own label.

## Explain the label

With `info`, a small "i" stands after the label, and its tip has the sentences that explain it. A `hint` is always visible, so use
it for a fact that a person needs while they type. See [Info tip](../overlays/info-tip.md).

## Show an error

Set `error` to say what is wrong and how to correct it. The control gets the error state, and a screen
reader says the text.

[A name that is in use](../../../examples/field/error.tsx)

## Show all errors of a form

Put [Form errors](form-errors.md) above the controls. It links each fault to its field.

## Put the name beside the control

With `row`, the name and the hint stand beside the control, for a page with many values that are saved at once. In a narrow place, they
stand above it. The width of the place counts, and not the one of the window.

[Values of a project](../../../examples/field/row.tsx)

With a `hint` or an `action`, a line below the control is always free, so nothing moves. It shows the `error`, or a small button
as the `action`, and at its end the `answer` to the last change. Without both, "Saved" stands below the name, and only an `error`
or a refused answer makes the row higher. The answers are the same as those of a [Setting](setting.md#say-what-happened).

## Label the control

Write a short label that names the value. A placeholder is not a label, because it goes away when the
user types.

## Properties

The field also accepts the attributes of a `div`.

[FieldProps](../../../../packages/ui/src/components/field.tsx#FieldProps)
