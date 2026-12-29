---
title: Reader
description: The details of one row, in a panel beside it.
order: 758
---

[Notes of the releases](../../../examples/reader/basic.tsx)

Use it if the user goes through a list and reads one row after the other. The page is dim, but the row stays bright, so the
user knows where they are. For a task, use a [Dialog](dialog.md). For filters and settings, use a [Drawer](drawer.md).

## Give it the row

`anchor` is the row, or an element in it, for example `event.currentTarget` of the press. Your code opens the reader with
`open` and `onOpenChange`. The reader is at the side with room for it, and at most 80% as high as the window. Its content
scrolls.

On a phone, the reader is at the bottom, and a pull down closes it. If the user cannot see the row, it is in the middle of
the window.

## Close it

To refuse the closing, to wait for its end, or to move the focus, see [Open and close](open-and-close.md).

## Properties

The other attributes go to the panel.

[ReaderProps](../../../../packages/ui/src/components/reader.tsx#ReaderProps)
