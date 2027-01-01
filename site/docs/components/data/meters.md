---
title: Meters
description: Small bars with more than one part, for states, shares, budgets and changes.
order: 512
---

[Steps of a build](../../../examples/meters/segments.tsx)

For one value, use a [Meter](../feedback/progress.md).

| You want to show | Use |
| --- | --- |
| The state of each item of a short list | `SegmentMeter` |
| The states of a group of items | `GroupMeter` |
| How a whole divides into 2 to 5 parts | `ShareMeter` |
| What is used, what will be used, and what was expected by now | `ForecastMeter` |
| What was added and removed | `DiffMeter` |

The height of a meter is fixed. The width of `GroupMeter`, `ShareMeter` and `ForecastMeter` comes from the place
around it. `SegmentMeter` and `DiffMeter` are small and go in a line of text.

## Name it, or say that it is decoration

Give `label`. A screen reader says it, and then all the values. `valueText` replaces the English words of the values,
for example in a different language.

When words beside the meter say the same, set `decorative` instead. A meter without one of the two does not compile.

Color alone does not show a state to all users. Write the numbers beside the meter when they matter.

## Show the state of each item

Give `states` in their fixed order, and the state of each item in `items`. A state with a `tone` has its color. A state
without one has the data color of its place in the list. `free` is for a state in which nothing happened yet: it has the light
color of an empty bar.

`SegmentMeter` shows one small part for each item, in the order of the items. With `sorted`, the parts are in the order of the
states, so it says how far a list of steps is. It is at most 102 px wide, and 54 px with `size="s"`, for a row of a list. If
the items have no room there, each state is one part.

[How far three tasks are](../../../examples/meters/how-far.tsx)

It is one drawing with one path for each state, so 24 items cost the same as 4.

## Show a group

`GroupMeter` sorts the items by state. With more than 16 items, each state is one part, as wide as its number of items.

[A few checks and many checks](../../../examples/meters/group.tsx)

## Show shares

Each part of `ShareMeter` is as wide as its share of the sum. The parts have the data colors in their order. With
`tone`, they are shades of one color.

[Space on a disk](../../../examples/meters/shares.tsx)

Give a part a `tone` if it says something, for example if the disk is full. `free` is for the part that nobody uses. `limit`
draws a mark, and `limitText` is the word below it. With `limitTone`, the mark has a color, for example `attention` if something
happens there. `MeterKey` has the words for the colors.

With `tone`, the first part is the darkest one. If a different part is the most important one, give each part its own `shade`, from
1 (the strongest) to 5: five shades are easy to tell apart, and also far from the part that is `free`. `MeterKey` takes the same
parts, and `MeterColor` takes a `shade` for a word in your own list.

[The parts of a memory, from light to dark](../../../examples/meters/shades.tsx)

[A disk with a limit](../../../examples/meters/disk.tsx)

In a cell of a [Table](table.md#compare-with-a-meter), set `whole`: then the bar is as long as its part of this amount. It is 10 px high,
and its length is exact, also if it is very short. It can have only one part.

## Show a budget

`ForecastMeter` shows the used amount, the forecast behind it, and a mark at `expected`. A value above `max` draws as
`max`. `expectedText` is the word below the mark. If the forecast is larger than `max`, the bar has a mark at its end. `ForecastKey` has
the words for the three marks, in the same colors.

[A budget of a month](../../../examples/meters/forecast.tsx)

## Show a change

`DiffMeter` shows added in green and removed in red. A part that is not zero is at least 3 px wide. For the numbers
beside it, use a [DiffCount](code-files.md#show-only-the-numbers).

[Changed files](../../../examples/meters/diff.tsx)

## Properties

The meters also accept the attributes of a `span`, and `SegmentMeter` those of an `svg`.

[SegmentMeterProps](../../../../packages/ui/src/components/meters.tsx#SegmentMeterProps)

[GroupMeterProps](../../../../packages/ui/src/components/meters.tsx#GroupMeterProps)

[MeterState](../../../../packages/ui/src/components/meters.tsx#MeterState)

[ShareMeterProps](../../../../packages/ui/src/components/meters.tsx#ShareMeterProps)

[MeterColorProps](../../../../packages/ui/src/components/meters.tsx#MeterColorProps)

[SharePart](../../../../packages/ui/src/components/meters.tsx#SharePart)

[ForecastMeterProps](../../../../packages/ui/src/components/meters.tsx#ForecastMeterProps)

[DiffMeterProps](../../../../packages/ui/src/components/meters.tsx#DiffMeterProps)
