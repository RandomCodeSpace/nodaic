---
title: Progress circle
description: A ring that shows how much of a task is done.
order: 603
---

[A backup in progress](../../../examples/progress-circle/basic.tsx)

Use it where there is little room, for example in a row or a card. Where there is room for a line, use
[Progress](progress.md).

## Change the size

[Three sizes](../../../examples/progress-circle/sizes.tsx)

`xs` is a ring of 16 px beside a word. Its line is thicker, so that a person sees the share at a glance. If the words beside it do
not say the value, give it as `valueText`.

[A share beside a word](../../../examples/progress-circle/word.tsx)

## Show an end that is not known

Leave out `value`.

[A ring that turns](../../../examples/progress-circle/endless.tsx)

## Say what the ring is

`label` is necessary. The children are a short text in the middle, for example a percent.

## Properties

The ring also accepts the attributes of a `div`.

[ProgressCircleProps](../../../../packages/ui/src/components/progress-circle.tsx#ProgressCircleProps)
