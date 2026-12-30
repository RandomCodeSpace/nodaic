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

## Show many short rows

`compact` makes low rows without lines. With `marks="word"`, the marks have a column of one width, so all titles start at
one place.

[Findings with a word as a mark](../../../examples/list/compact.tsx)

`lines` puts a thin line between the rows of a compact list. In a [Prose](../text/prose.md), the marks with words and the
names of a [Description list](description-list.md) have one width, so all blocks of a text start at the same edges.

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
