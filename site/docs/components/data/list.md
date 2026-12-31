---
title: List
description: Rows of the same kind, each with a title, a mark and actions.
order: 502
---

[Members of a team](../../../examples/list/basic.tsx)

Use a list for things that have a name and a short text. To compare fields, use a [Table](table.md). For
events in their order, use a [Timeline](timeline.md).

## Add actions to a row

Set `actions` to buttons or a state at the end of a row.

[Invitations with buttons](../../../examples/list/actions.tsx)

## Mark a row

Set `mark` to an icon or a [Dot](dot.md) before the text.

[Files with an icon](../../../examples/list/mark.tsx)

With `chosen`, a row has a surface and a line at its start: it is the present or the new one. If a press on the row chooses
it, use a [Row](row.md).

## Show a long list

`dense` has less space in each row. All rows have one height, also a row with a button. For a name that opens a page, use a
[Link](../text/link.md) with `quiet`: a list of blue lines is loud.

[Files that open](../../../examples/list/dense.tsx)

## Show columns

With `columns`, the values in `cells` and the buttons of all rows stand below each other. A row is 52 px high, or 40 px with `dense`.
In a narrow place, the number stands beside the title, and the other values below the text. With large letters on a phone, all of them stand below it. A number can be a `Button`: for a
finger, it keeps its area of 44 px above the control of the row.

[Working copies with their size](../../../examples/list/columns.tsx)

Give a `ListCell` the same `width` in each row. `share` draws a line below a number, so a person sees the largest one at once. For a
row that is turned off, set `off` and say why in a cell. For more than one number in each row, use a [Table](table.md).

### Ask before a loss

Set `question`. The row keeps its place and its name, the question opens below them, and the safe button takes the place of
`actions`. It works as a [Question](../forms/question.md).

### Open a form in the place of a row

Give a `ListItem` the `title` `null`, and the form as its children: they have the width of the list, between its lines. Such an item has no
`mark`, no `actions` and no `answer`.

### Say what happened

Set `answer` after a change in the row, and `null` at rest, as in a [Setting](../forms/setting.md). With `columns`, "Saved" and its "Undo"
stand on the line of the title. In other lists and in a narrow place, they have a line below the row while they are there. The title and
the control keep their places.

### Keep the place of a row that is gone

Set `gone` after an action that a person can take back. The row says what happened and has "Undo". Nothing comes below the pointer.
If it comes back at a different place of the list, the page scrolls to it and lights it.
After 8 seconds, and not while the pointer or the keyboard is there, `onEnd` runs: then take the item out of the list. In
[Rows](rows.md), `leave` does the same.

## Show many short rows

`compact` makes low rows without lines, and `compact="tight"` makes them 24 px high, for example for many files. With `marks="word"`, the marks have a column of one width, so all titles start at
one place.

[Findings with a word as a mark](../../../examples/list/compact.tsx)

`lines` puts a thin line between the rows of a compact list. In a [Prose](../text/prose.md), the marks with words and the
names of a [Description list](description-list.md) have one width, so all blocks of a text start at the same edges.

In a list with `compact="tight"`, the children of an item stand beside its title in one line, and all of them start at one place. A text without room ends with
"…", and the pointer shows all of it. In a narrow place, it stands below the title, and a finger gets all of its words. With `lines`, a row is 28 px high.

[Checks that passed](../../../examples/list/tight.tsx)

## Show steps

`marks="number"` shows the number of each row and makes an ordered list.

[Steps with numbers](../../../examples/list/steps.tsx)

## Name buttons that repeat

Each button in a row needs a name of its own, for example "Remove Jon Bell". A screen reader user can hear
the buttons without the row.

## Properties

`List` also accepts the attributes of a `ul`. `ListItem` also accepts the attributes of a `li`.

[ListProps](../../../../packages/ui/src/components/list.tsx#ListProps)

[ListItemProps](../../../../packages/ui/src/components/list.tsx#ListItemProps)

[ListCellProps](../../../../packages/ui/src/components/list.tsx#ListCellProps)

[ItemGone](../../../../packages/ui/src/components/undo-in-place.tsx#ItemGone)
