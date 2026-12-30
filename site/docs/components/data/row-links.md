---
title: Row links
description: Lines beside a list that show which row belongs to which other row.
order: 502
---

[Tasks that wait for other tasks](../../../examples/row-links/basic.tsx)

Put `RowLinks` around a [List](list.md), a [Row](row.md) list or your own rows. A line starts at the ring of one row and
ends at the arrow of a different one. Move the pointer or the focus to a row, and its lines stay strong.

For steps with places of their own, use a [Graph](../../graph.md). For events in their order, use a
[Timeline](timeline.md).

## Name the rows

`rows` has the keys of the rows in their order, and each row has its key in `data-row`. With the order, the space for the
lines is there before the script starts, so the rows do not move.

TypeScript finds a wrong key in `links` if it knows the keys, for example from a list with `as const`. A link to a row that
is not there, or to the row itself, does nothing.

## Cross a heading

Other elements can be between the rows.

[A plan for two weeks](../../../examples/row-links/groups.tsx)

`tone` gives the line a color: `neutral`, `info` or `warning`.

## Say it in words

The lines are only for the eyes. A screen reader does not get them, and they are not on a printed page. So say in each row
which one it waits for.

## Know the limit

Lines with the same start or the same end share one line. There are at most five lines beside each other, so the space
never becomes wider. If there are more, the longest links show only their ring and their arrow, and the pointer, the focus
or a tap on the row shows the complete line.

The rows must not scroll in a box inside `RowLinks`. Put `RowLinks` into the box that scrolls.

## Properties

`RowLinks` also accepts the attributes of a `div`.

[RowLinksProps](../../../../packages/ui/src/components/row-links.tsx#RowLinksProps)

[RowLink](../../../../packages/ui/src/components/row-links.tsx#RowLink)
