---
title: Row
description: One line of a list that a press opens or chooses. With a mark, a second line, facts and small actions.
order: 506
---

[Runs with their state](../../../examples/row/basic.tsx)

Use it for a list where a press on the line does something. If the line only shows something, or has its own
buttons and links in it, use a [List](list.md).

## Choose a kind

| You give | The row is |
| --- | --- |
| `onClick` | A button |
| `href` | A link |
| `expanded` | A button that opens what is below it |
| none of them | A plain line with the same measures |

A change from one kind to another one moves nothing. `chosen` marks the row that the user looks at. It has a line at its
start, so it is clear also without its color.

## Add a second line and actions

`detail` is the second line, and `end` is a fact at the end. `actions` are small buttons. They take the place of the fact
while the pointer or the focus is on the row, and nothing moves. A finger sees them always.

[People with actions](../../../examples/row/detail.tsx)

If a menu has the same actions on a touch screen, set `actionsOnTouch="hidden"`.

## Show a tree

`level` moves a row to the right. With `rename`, F2 or a double press puts a field into the place of the name. Enter
keeps the new name, and Escape does not.

[Folders and files](../../../examples/row/tree.tsx)

For a very large tree with its data in one object, use a [Tree](tree.md).

## Use a wide row

`detailPlace="beside"` puts the detail on the first line. If there is not enough room, it goes to a second line by itself.

[A list of settings](../../../examples/row/beside.tsx)

## Use the keyboard

A `RowList` is one tab stop.

| Key | What it does |
| --- | --- |
| Up, Down, Home, End | Go to a different row |
| Right | Opens the row, or goes to its actions |
| Left | Closes the row, goes back from an action, or goes to the row above in the tree |
| Enter, Space | Press the row |
| F2 | Changes the name, if the row has `rename` |

If the row with the focus goes away, the focus goes to the row that is now in its place.

## Properties

A row also accepts the attributes of a button or of a link.

[RowProps](../../../../packages/ui/src/components/row.tsx#RowProps)

[RowAction](../../../../packages/ui/src/components/row.tsx#RowAction)

[RowRename](../../../../packages/ui/src/components/row.tsx#RowRename)

[RowListProps](../../../../packages/ui/src/components/row.tsx#RowListProps)

[RowGroupProps](../../../../packages/ui/src/components/row.tsx#RowGroupProps)
