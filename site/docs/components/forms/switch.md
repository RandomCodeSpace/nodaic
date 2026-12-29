---
title: Switch
description: Turns one setting on or off with an immediate effect.
order: 206
---

[Two settings of a project](../../../examples/switch/basic.tsx)

Use a switch when the setting changes at once. In a form with a "Save" button, use a
[Checkbox](checkbox.md). For a mode of a view, use a [Toggle button](../actions/toggle-button.md).

## Save the setting

Save the value in `onCheckedChange`.

[A setting that is saved](../../../examples/switch/controlled.tsx)

## Show a short value

Set `detail` for a value beside the label.

[A setting with a price](../../../examples/switch/detail.tsx)

## Label the switch

The children are the label. Name the thing that is on or off, and do not change the text when the state
changes.

If the text is at a different place, for example at the other side of a row, give the switch `aria-labelledby` with the
`id` of the text. If there is no text, use `aria-label`. A switch without a name does not compile.

[A text at the other side](../../../examples/switch/row.tsx)

## Properties

The switch also accepts the attributes of an `input`.

[SwitchProps](../../../../packages/ui/src/components/switch.tsx#SwitchProps)
