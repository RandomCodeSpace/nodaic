---
title: Slider
description: Selects a number on a line, or a range with two ends.
order: 210
---

[The volume of alerts](../../../examples/slider/basic.tsx)

Use a slider when the approximate place is more important than the exact value. For an exact number, use a
[Number input](number-input.md).

## Say the unit

Set `valueText` to show the value in words. A screen reader says the same text.

[A timeout in minutes](../../../examples/slider/text.tsx)

## Select a range

Use `RangeSlider` for a lowest and a highest value.

[A price range](../../../examples/slider/range.tsx)

## Set the steps and the limits

Set `min`, `max` and `step`. The steps start at `min`. A value between two steps goes to the nearest step, so
the last value can be less than `max`. From 0 to 10 with a step of 3, it is 9.

## Mark the steps

Set `marks` for the values that help to find a place.

[Marks on the line](../../../examples/slider/marks.tsx)

## Name the slider

Put it in a [Field](field.md), or give it `aria-label`. A range also has a name for each end: set
`lowLabel` and `highLabel`.

## Properties

`Slider` also accepts the attributes of an `input`. `RangeSlider` also accepts the attributes of a `div`.

[SliderProps](../../../../packages/ui/src/components/slider.tsx#SliderProps)

[RangeSliderProps](../../../../packages/ui/src/components/slider.tsx#RangeSliderProps)

[SliderMark](../../../../packages/ui/src/components/slider.tsx#SliderMark)
