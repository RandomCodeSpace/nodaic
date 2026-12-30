---
title: Stop track
description: One choice from a few that have an order, on a line with stops.
order: 210
---

[The quality of a picture](../../../examples/stop-track/basic.tsx)

Use it for two to seven choices from the lowest one to the highest one. The line is filled up to the chosen stop. For choices
without an order, use a [Segmented](segmented.md). For a number, use a [Slider](slider.md).

The name of the chosen stop is below the line. While the pointer or the focus is on a different stop, the name of that stop shows.
The place for the longest name is always there, so nothing moves.

## Say that no stop is chosen

Without a `value` that is one of the stops, nothing is filled. `emptyText` stands in the place of the name then, for example
"Automatic".

## Say why a stop is off

Give the stop `disabled` and a `reason`. The track shows the reason all the time, for example "Highest: This computer has
too little memory." Stops with the same reason have one line together. The keys reach such a stop, and nobody can choose it.

## Use it in a menu

Put it between the items of a [Menu](../overlays/menu.md). A choice keeps the menu open. With `names="title"`, the title line
is as the other rows of the menu: the title at the start, and the name of the chosen stop at the end.

[The speed of copies](../../../examples/stop-track/menu.tsx)

## Add an action

`action` is a small button in the title line, for example to go back to the normal stop. It can have an `icon`.

## Name the two ends

`ends` has two quiet words below the track, for example "Faster" and "Better". The name of a stop is between them.

## Use the keyboard

| Key | What it does |
| --- | --- |
| Left, Right | Go to the next stop on this side, and choose it |
| Home, End | Go to the first and the last stop |
| Up, Down | In a menu, they leave the track. In a page, they go to the stop before and after |

## Properties

[StopTrackProps](../../../../packages/ui/src/components/stop-track.tsx#StopTrackProps)

[Stop](../../../../packages/ui/src/components/stop-track.tsx#Stop)

[StopTrackAction](../../../../packages/ui/src/components/stop-track.tsx#StopTrackAction)
