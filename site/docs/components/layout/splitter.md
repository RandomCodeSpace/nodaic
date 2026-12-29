---
title: Splitter
description: Panes that the user can make larger or smaller.
order: 303
---

[A list and its details](../../../examples/splitter/basic.tsx)

Use it in an application where the user decides how much room each part gets. For a fixed layout, use a
[Grid](grid.md). For the sidebar and the panels of an application, use a [Workspace](workspace.md).

## Put the panes above each other

Set `direction="column"`.

[An editor above its output](../../../examples/splitter/column.tsx)

## Close a pane

Set `collapsible` on a pane. Enter or a double press on the line closes and opens it.

[A panel that closes](../../../examples/splitter/collapse.tsx)

## Name each pane

`label` is the name of the pane and of the line after it. The line is a stop for the Tab key. The arrow
keys move it by 5%, or by 20% with Shift. Home and End go to the limits, and Escape stops a drag.

## Use content that is slow to draw

Set `resize="line"`. Then a drag moves only the line, and the panes change at the end. `onValueChange` always runs at the
end of a drag.

## Properties

The splitter also accepts the attributes of a `div`.

[SplitterProps](../../../../packages/ui/src/components/splitter.tsx#SplitterProps)

[SplitPane](../../../../packages/ui/src/components/splitter.tsx#SplitPane)
