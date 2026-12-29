---
title: Form errors
description: Lists all faults of a form above its controls.
order: 217
---

[Send an empty form](../../../examples/form-errors/basic.tsx)

Use it when the user sends a form that has faults. For one fault of one control, the `error` of the
[Field](field.md) is sufficient.

## Link each fault to its control

The `id` of a fault is the `id` of the control. Show the same text as the `error` of the field.

## Change the title

Set `title` to change the text above the list.

[A title of your own](../../../examples/form-errors/title.tsx)

## Keep the focus on the list

The list gets the focus when it appears, so a screen reader says it. Show it only after the user sends the
form, not while they type.

## Properties

The list also accepts the properties of a [Note](../feedback/note.md), except `tone`.

[FormErrorsProps](../../../../packages/ui/src/components/form-errors.tsx#FormErrorsProps)

[FormError](../../../../packages/ui/src/components/form-errors.tsx#FormError)
