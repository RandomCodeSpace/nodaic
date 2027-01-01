---
title: Reader
description: The details of one row, in a window beside its list.
order: 758
---

[Notes of the releases](../../../examples/reader/basic.tsx)

Use it if the user goes through a list and reads one row after the other. For a task, use a [Dialog](dialog.md). For
filters and settings, use a [Drawer](drawer.md).

## Give it the row

`anchor` is the row, or an element in it, for example `event.currentTarget` of the press. Your code opens the reader with
`open` and `onOpenChange`.

The reader stands beside the list, with its top at the row. So the user can still read the list. The list is the sidebar,
the panel, the window or the box that scrolls around the row. Without room at a side, the reader is below or above the
row.

For a button that is not in a list, for example a count in a text, the reader is below or above the button. If its height
does not fit there, it is beside the button. The place stays while the content grows.

The page is dim, but the row is less dim than the page, so the user knows where they are. A press on it closes the reader.
Set `showAnchor={false}` if the shade must cover the row too.

On a phone, the reader is at the bottom, and a pull down closes it. If the user cannot see the row, it is in the middle of
the window.

## Read a row of a window

The row can be in an open [Dialog](dialog.md) or [Drawer](drawer.md). The reader then stands beside this window, and the
window stays bright. `Escape` and a press on the window close only the reader. The focus goes back to the row.

## Fill the head and the foot

`aside` is something small at the end of the head, before the close button, for example a count or a
[Tag](../data/tag.md). If the title is too long, it is below the title. `hints` are the keys that work in the reader. They stand in a quiet line at the bottom, or
beside the `actions`. A phone does not show them. A [Dialog](dialog.md) and a [Drawer](drawer.md) have the same places, and a [Popover](popover.md) has an `aside`.

## Close it

To refuse the closing, to wait for its end, or to move the focus, see [Open and close](open-and-close.md).

A press outside never closes it while it has text that is not saved, see [Keep the text of the user](open-and-close.md#keep-the-text-of-the-user).

## Properties

The other attributes go to the window.

[ReaderProps](../../../../packages/ui/src/components/reader.tsx#ReaderProps)
