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

## Use two lines

`detail` is the second line. Each line has its own fact at the end: `end` and `detailEnd`. A long `end` gets the room that a short title does not need, and if
both are long, each has a half of the line. A small mark stands at the first
line, and an `Avatar` in the middle of both.

A long title ends with points. With `wrap`, it can have a second line. With `wrap="all"`, it is never cut.

`more` is a small button in the second line that is always there. Its `hint` shows after a press, also with a finger.

[Reports with their parts](../../../examples/row/navigation.tsx)

## Add actions

`actions` are small buttons. They take the place of `end` while the pointer or the focus is on the row, and nothing moves. A
finger sees them always. An action that is off can have a `reason`.

[People with actions](../../../examples/row/detail.tsx)

An action can also open a menu, and the complete row can have a context menu. Use one
[Shared menu](../overlays/shared-menu.md) for all rows.

With `more` too, the actions stand before it. With a finger, all of them stand side by side. In a very narrow list, the actions
then take more than one line, and the row becomes higher. So use a menu for more than two actions there.

If a menu has the same actions on a touch screen, set `actionsOnTouch="hidden"`.

## Show a tree

`level` moves a row to the right. With `rename`, F2 or a double press puts a field into the place of the name. Enter
keeps the new name, and so does a press outside. Escape does not.

`onDone` gets the new name. It gets `null` if the user pressed Escape or changed nothing, and `''` if they took the name away.
So your application can go back to a name of its own for `''`, or keep the old one.

`suggest` puts a button into the field that finds a name. If its `run` gives nothing, the field closes, and the name can come later with your data. If it cannot do this now, set `disabled` and say why with `reason`.

[Folders and files](../../../examples/row/tree.tsx)

For a very large tree with its data in one object, use a [Tree](tree.md).

## Open and fold with one row

Without `onClick` and `href`, a press on the row opens and closes what is below it. If the press opens a page, the arrow is a
button of its own. Give it a name with `foldLabel`, and put it at the start or at the end with `foldPlace`.

## Open a row in its place

[Commands](../../../examples/row/open.tsx)

With `contentOf`, a row that is `expanded` becomes a light card with your content below its line. Your application says which
rows are open. Escape closes the card, and the focus goes back to the row. With `foldPlace="none"`, the row has no arrow. For a
long list, use [Rows](rows.md#open-a-row-in-its-place).

## Open a window from a row

Set `opens` to `dialog`, `menu` or `panel`, and `expanded` while it is open. The row then has no arrow and no fold keys.

To say "here it is" after a jump to a row, call `flash(element)`. With less movement, the light stays still for a moment.

The buttons at the end show at the pointer or the focus. To keep them visible, set `actionsShow="always"`.

## Group the rows

A `RowGroup` has a title that folds its rows. With `card`, it has its own surface.
With `fixed`, its title is only a text. With `head`, a `Row` with its own press is the title. For a quiet one, for example
the words and the time of a message that a press goes to, use a `Row` with `size="tiny"`, `look="quiet"` and `end`. It can stand above a
different list too.

[A release with its steps](../../../examples/row/card.tsx)

## Use a wide row

`detailPlace="beside"` puts the detail on the first line. If there is not enough room, it goes to a second line by itself.

[A list of settings](../../../examples/row/beside.tsx)

## Say what is new

`look="strong"` is for a row that is new or needs a person. `look="quiet"` is for a row with nothing left to do.

`tone="danger"` gives one row a light area in the color of a failure, and `tone="attention"` in the color of a question. Use it
for one row that a person must see first, and say the reason in `detail`. In a list where many rows have a state, use
[Rows](rows.md).

## Use the keyboard

A `RowList` is one tab stop. Put a `RowArea` around some lists and single rows, and all of them together are one tab stop.
Tab goes to the chosen row. After the user was in the list, it goes to the row that had the focus last.

| Key | What it does |
| --- | --- |
| Up, Down, Home, End | Go to a different row |
| Right | Opens the row, or goes to its actions and then to `more` |
| Escape | Closes a row that is open in its place |
| Left | Closes the row, goes back from an action, or goes to the row above in the tree |
| Enter, Space | Press the row |
| F2 | Changes the name, if the row has `rename` |

If the row with the focus goes away, the focus goes to the row that is now in its place.

## Properties

A row also accepts the attributes of a button or of a link.

[RowProps](../../../../packages/ui/src/components/row.tsx#RowProps)

[RowAction](../../../../packages/ui/src/components/row.tsx#RowAction)

[RowMore](../../../../packages/ui/src/components/row.tsx#RowMore)

[RowRename](../../../../packages/ui/src/components/row.tsx#RowRename)

[RowListProps](../../../../packages/ui/src/components/row.tsx#RowListProps)

[RowGroupProps](../../../../packages/ui/src/components/row.tsx#RowGroupProps)
