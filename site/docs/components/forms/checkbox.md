---
title: Checkbox
description: Turns one item on or off in a form.
order: 205
---

[Two options of a report](../../../examples/checkbox/basic.tsx)

Use a checkbox when the change has an effect only after the user sends the form. For an immediate effect,
use a [Switch](switch.md). For one choice from a few, use a [Radio group](radio-group.md).

## Show a short value

Set `detail` to show a value at the end of the line, for example a count.

[Filters with counts](../../../examples/checkbox/detail.tsx)

## Select all items

Set `mixed` when only some of the items below are selected. The next press selects all of them.

[A checkbox for all invoices](../../../examples/checkbox/mixed.tsx)

## Label the checkbox

The children are the label. Say what is true when the box is checked. For a group of checkboxes, put them
in a [Fieldset](fieldset.md) with a `legend`.

In a table, the row has the text already. Then use `aria-label`, or `aria-labelledby` with the `id` of the text. A checkbox
without a name does not compile.

[A checkbox in each row](../../../examples/checkbox/table.tsx)

## Properties

The checkbox also accepts the attributes of an `input`.

[CheckboxProps](../../../../packages/ui/src/components/checkbox.tsx#CheckboxProps)
