---
title: Reader
description: The details of one row, in a window below or above it.
order: 758
---

[Notes of the releases](../../../examples/reader/basic.tsx)

Use it if the user goes through a list and reads one row after the other. For a task, use a [Dialog](dialog.md). For
filters and settings, use a [Drawer](drawer.md).

## Give it the row

`anchor` is the row, or an element in it, for example `event.currentTarget` of the press. Your code opens the reader with
`open` and `onOpenChange`. The reader is below the row, or above it if there is more room. It is at most 80% as high as
the window, and its content scrolls.

On a phone, the reader is at the bottom, and a pull down closes it. If the user cannot see the row, it is in the middle of
the window.

Set `showAnchor` to keep the row bright while the page is dim.

## Fill the head and the foot

`aside` is something small beside the title, for example a count or a [Tag](../data/tag.md). The head then stays on one
line, and a long title is cut. `hints` are the keys that work in the reader. They stand in a quiet line at the bottom, or
beside the `actions`. A phone does not show them. A [Dialog](dialog.md) and a [Drawer](drawer.md) have the same places.

## Close it

To refuse the closing, to wait for its end, or to move the focus, see [Open and close](open-and-close.md).

## Properties

The other attributes go to the window.

[ReaderProps](../../../../packages/ui/src/components/reader.tsx#ReaderProps)
