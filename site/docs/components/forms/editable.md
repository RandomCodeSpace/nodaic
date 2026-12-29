---
title: Editable
description: A text that the user can change in its place.
order: 215
---

[A title that can change](../../../examples/editable/basic.tsx)

Use it for a title or a short value that the user often reads and sometimes changes. In a form, use a
[Text input](text-input.md).

## Save the new text

`onValueChange` runs when the user saves: with Enter or with a press outside. Escape brings back the old
text.

[A branch name that is saved](../../../examples/editable/controlled.tsx)

## Refuse an empty text

Set `required`. Then the component does not save an empty text.

[A necessary name](../../../examples/editable/required.tsx)

## Name the text

It is always an input, so give it `aria-label` or put it in a [Field](field.md).

## Properties

The input also accepts the attributes of an `input`.

[EditableProps](../../../../packages/ui/src/components/editable.tsx#EditableProps)
