---
title: Resize handle
description: The line at the edge of a part that the user moves to change its size.
order: 316
---

[A list with a width of its own](../../../examples/resize-handle/basic.tsx)

It is the line of a [Workspace](workspace.md), for a layout of your own. For panes that share one place, use a
[Splitter](splitter.md).

Put it into the part that gets the size, and give this part `position: relative`. The line lies over the edge that `edge` names:
`end`, `start`, `top` or `bottom`.

## Keep the size

Your application keeps `value` in pixels and gives it to the part. In a drag, only the line moves, and `onValueChange` runs one
time at the end. `min` and `max` are the limits. Enter and a double press bring back the `normal` size.

## Use one width on two pages

Give the same number to the `size` of a sidebar in a [Workspace](workspace.md#know-the-sizes). Then the list has one width on a page with the sidebar and on a page without it.

[A list on two pages](../../../examples/resize-handle/shared.tsx)

## Use the keyboard

| Key | What it does |
| --- | --- |
| Left, Right, or Up, Down | Move the line by 16 px, or by 64 px with Shift |
| Home, End | Go to the limits |
| Enter | Brings back the normal size |
| Escape | Stops a drag |

`label` is the name of the part, and a screen reader says it for the line too. Give the id of the part as `controls`.

## Properties

The line also accepts the attributes of a `div`. With a `className`, you can give it a different place.

[ResizeHandleProps](../../../../packages/ui/src/components/resize-handle.tsx#ResizeHandleProps)
