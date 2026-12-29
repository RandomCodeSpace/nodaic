---
title: Field
description: Gives a control its label, its hint and its error.
order: 200
---

[A field with a hint](../../../examples/field/basic.tsx)

Put each form control that has no label of its own in a `Field`. For controls that belong together, for
example an address, use a [Fieldset](fieldset.md). A [Checkbox](checkbox.md) and a [Switch](switch.md)
have their own label.

## Show an error

Set `error` to say what is wrong and how to correct it. The control gets the error state, and a screen
reader says the text.

[A name that is in use](../../../examples/field/error.tsx)

## Show all errors of a form

Put [Form errors](form-errors.md) above the controls. It links each fault to its field.

## Label the control

Write a short label that names the value. A placeholder is not a label, because it goes away when the
user types.

## Properties

The field also accepts the attributes of a `div`.

[FieldProps](../../../../packages/ui/src/components/field.tsx#FieldProps)
