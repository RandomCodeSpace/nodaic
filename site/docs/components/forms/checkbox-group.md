---
title: Checkbox group
description: Some choices from a few that are all visible.
order: 202
---

[Parts of a backup](../../../examples/checkbox-group/basic.tsx)

Use it when the user can select more than one. For one choice, use a [Radio group](radio-group.md).

`help` is a quiet second line, and `detail` is a short value at the end. With `variant="rows"`, the lines are low and have
the complete width.

The values have the order of the options, and not the order of the presses.

## Use columns

[Systems and chips](../../../examples/checkbox-group/columns.tsx)

With `columns`, short options stand beside each other in cells of 168 px or more, and wider ones if a name has 20
letters or more. If a `label` is an element, say with `letters` how many
letters the longest one has. The arrow keys then go through them in both
directions, and around at the ends. Space changes the one with the focus, and Tab also goes to each one.

## Properties

[CheckboxGroupProps](../../../../packages/ui/src/components/checkbox-group.tsx#CheckboxGroupProps)

[RadioOption](../../../../packages/ui/src/components/radio-group.tsx#RadioOption)
