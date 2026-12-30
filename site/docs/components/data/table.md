---
title: Table
description: Records in rows and columns that fit a narrow screen.
order: 500
---

[Runs of a project](../../../examples/table/basic.tsx)

Use a table to compare records with the same fields. For one record, use a
[Description list](description-list.md). For rows with a title and a short text, use a [List](list.md).

## Fit a narrow screen

A table never scrolls to the side, and no column is cut. If the columns have no room, each row becomes a group: its name, and
below it the name and the value of each column. Two numbers are beside each other. You do not set anything for this, and a
screen reader still reads a table.

[Costs with five numbers](../../../examples/table/numbers.tsx)

If a column is not important in a narrow table, set `from` to hide it there.

[Columns that hide](../../../examples/table/narrow.tsx)

## Show the chosen row

Set `current` to the key of the row that the page shows in detail. It has the type that `rowKey` gives.

[A chosen invoice](../../../examples/table/current.tsx)

## Say that there is nothing

Set `empty` to say why the table has no rows.

[A search with no result](../../../examples/table/empty.tsx)

## Name the table

`caption` is necessary. It is hidden unless you set `showCaption`. The first column names the row, so put
the name or the number of the record there. Give each column a `header`.

## Put it in a narrow panel

`size="small"` gives the table low rows and less space.

## Properties

The table also accepts the attributes of a `table`.

[TableProps](../../../../packages/ui/src/components/table.tsx#TableProps)

[Column](../../../../packages/ui/src/components/table.tsx#Column)
