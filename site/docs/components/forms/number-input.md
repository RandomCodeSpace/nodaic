---
title: Number input
description: Takes an exact number, with two buttons that change it in steps.
order: 202
---

[A number of retries](../../../examples/number-input/basic.tsx)

Use it when the exact value is important. If the approximate place is more important, use a
[Slider](slider.md). For a code that only has digits, use a [Pin input](pin-input.md).

## Show money and percent

Set `format` to show the number in a unit. A form and `onValueChange` get the plain number.

[A budget and a limit](../../../examples/number-input/format.tsx)

## Read the value

`onValueChange` gives `null` if the input is empty.

[The cost of more seats](../../../examples/number-input/value.tsx)

## Label the input

Put it in a [Field](field.md). The arrow keys and the page keys change the number, so the two buttons are
not stops for the Tab key.

## Properties

The input also accepts the attributes of an `input`.

[NumberInputProps](../../../../packages/ui/src/components/number-input.tsx#NumberInputProps)
