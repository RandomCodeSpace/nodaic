---
title: Document tabs
description: A row of open documents that the user can close.
order: 708
---

[Open files](../../../examples/document-tabs/basic.tsx)

Use it for documents that the user opens and closes, for example files. For a few fixed views of one object, use
[Tabs](tabs.md).

## Keep the list and the chosen tab

Your application keeps the list of tabs and the chosen one. In `onClose`, take the tab out of the list. The row then
gives the choice to the next tab, or to the one before it, and calls `onValueChange`. Set `fixed` for a tab that
stays open.

Keep your own panels. Draw only the chosen one, in a `DocumentTabPanel`. Give it the `id` of the tabs as `tabs`, and
the chosen `value`.

## Use the keyboard

The row is one stop. The arrow keys, `Home` and `End` move between the tabs and show the document. `Delete` closes the
chosen tab. A press with the middle mouse button also closes a tab.

## Show long names

A label of more than 9 characters can be cut in the middle. Its last 7 characters stay visible. A tooltip shows the full
text: set `tooltip`, for example to the path of a file. A short label is never cut.

When the tabs do not fit, the row scrolls sideways. A sign at the edge says that there are more. Set `shrinks` on a tab
that must give up its width before the others, for example a long command.

[Numbers and a long command](../../../examples/document-tabs/detail.tsx)

`detail` shows after the label and is part of the name of the tab. Keep it short, and give the same value again
when nothing changes. Then only a changed tab is drawn again.

## Say it in your language

The words for the close button and for "Delete closes this tab" come from [`Translation`](../../languages.md).

## Properties

The tabs also accept the attributes of a `div`.

[DocumentTabsProps](../../../../packages/ui/src/components/document-tabs.tsx#DocumentTabsProps)

[DocumentTab](../../../../packages/ui/src/components/document-tabs.tsx#DocumentTab)

[DocumentTabPanelProps](../../../../packages/ui/src/components/document-tabs.tsx#DocumentTabPanelProps)
