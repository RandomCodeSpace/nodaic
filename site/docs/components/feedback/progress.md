---
title: Progress
description: A bar that shows how much of a task is done, or how much of a limit is used.
order: 602
---

[A release in progress](../../../examples/progress/basic.tsx)

Use `Progress` for a task that ends. Use `Meter` for an amount that goes up and down, for example a budget.
Where there is little room, use a [Progress circle](progress-circle.md).

## Show an end that is not known

Leave out `value`.

[A task without an end](../../../examples/progress/endless.tsx)

## Show an amount

Use `Meter`. Set `tone` when the amount gets near the limit.

[Used storage](../../../examples/progress/meter.tsx)

`mark` draws a line across the bar, for example for a limit, and `markText` is the word below it. The word is always inside of the
bar. A screen reader does not say it, so put it into `valueText` too.

## Change the height

`Meter` has `size`: `small` is 4 px, `medium` 6 px and `large` 8 px. Without it, the look sets the height. For a
bar with more than one part, use the [Meters](../data/meters.md).

## Say what the bar is

`label` is necessary. Set `valueText` when a percent is not the right unit. Show the same text beside the
bar, so that all users get it.

## Properties

Both also accept the attributes of a `div`.

[ProgressProps](../../../../packages/ui/src/components/progress.tsx#ProgressProps)

[MeterProps](../../../../packages/ui/src/components/progress.tsx#MeterProps)
