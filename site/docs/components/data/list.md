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

## Name buttons that repeat

Each button in a row needs a name of its own, for example "Remove Jon Bell". A screen reader user can hear
the buttons without the row.

## Properties

`List` accepts the attributes of a `ul`. `ListItem` also accepts the attributes of a `li`.

[ListItemProps](../../../../packages/ui/src/components/list.tsx#ListItemProps)
