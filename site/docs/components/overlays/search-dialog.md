---
title: Search dialog
description: A search in a window near the top, with your own rows and a preview.
order: 759
---

[Search in pages](../../../examples/search-dialog/basic.tsx)

Use it to look for something in the complete application. For commands, use a
[Command palette](../navigation/command-palette.md). To choose one value in a form, use a
[Combobox](../forms/combobox.md).

## Look for the rows

Your application has the text in `query`, and gives new `options` when it changes. The rows are the same as in a
[Choice list](../data/choice-list.md), with a `group`, a `detail` and a `mark`. Set `loading` while you wait for a
server. The rows that are there stay.

If the user has a choice already, give it as `current` and `start`. Its row has a check mark, and is in view from the start.

The focus stays in the field. The arrow keys move in the rows, and `Enter` takes one. The window closes, and then `onTake`
runs.

## Show more of a row

`onHighlight` tells the row that the user is on. Show its content in `preview`. A narrow window has no preview, so
the preview must not be the only place for something important. `foot` is a line at the bottom, for example a link to a page with all
results. The `hints` with the keys are below it, as the last line. `tools` are below the field, for example a filter.

## Close it

To refuse the closing, to wait for its end, or to move the focus, see [Open and close](open-and-close.md).

## Properties

The other attributes go to the window.

[SearchDialogProps](../../../../packages/ui/src/components/search-dialog.tsx#SearchDialogProps)
