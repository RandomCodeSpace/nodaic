---
title: Data table
description: A table for many records, with sort, filters, selection, actions and details.
order: 1000
---

The data table is in the package `@nodaic/table`. Load its styles one time, after the
[styles of `@nodaic/ui`](../start.md). `TableTranslation` translates its texts. See
[Languages](../languages.md).

```ts
import '@nodaic/table/styles.css';
```

[Runs of a project](../../examples/data-table/basic.tsx)

Use `DataTable` when the user searches, sorts or selects records. For a few rows that the user only reads, use
[Table](../components/data/table.md): it is much smaller. A column takes part in the sort, the search, the
filters and the export only if it has a `value`.

Define `columns` and `rows` outside of the component, or keep the same arrays between renders.

## Sort and filter

A press on a head sorts, and a press with Shift adds a column. Set `searchable` for a search, and `filter` on
a column for a filter of its own.

[A table with a search and filters](../../examples/data-table/filter.tsx)

A sort puts "item 9" before "item 10", and "900 B" before "12 KB". A row without a value is last, and "—" and "n/a" are no value.

The heads are one stop for the Tab key. The left and right arrow keys, Home and End go to the other heads.

Set `show: 'bar'` on a column of numbers to show the share of the largest one below each number. For a state or a path in
a cell, use `StateCell` and `PathCell` of `@nodaic/table/cells`.

## Select rows and act on them

Set `selectable`, and keep the keys with `selected` and `onSelectedChange`. `actions` gives the actions of one
row. An action with an icon is a button in the row. Use at most two of them.

[Invoices to send](../../examples/data-table/actions.tsx)

## Show more about a row

Set `detail`. The row then opens.

To show a row at a different place of the page, set `current` to its key. With `onCurrentChange`, the first cell of each
row is a button.

[Details of a run](../../examples/data-table/detail.tsx)

## Fit a narrow screen

A table never scrolls to the side, and it breaks a word only if one column alone has no room for it. A column whose longest word has no room goes
into the row that opens. The first column always stays, and then the other columns in their order. Set `from`
on a column that can go first: it is also in the open row if the table is narrower than this width.

## Name the table

`caption` is the name of the table. Set `showCaption` to show it. The first column names each row, also in the
name of its checkbox and its buttons, so give it a `value` that is unique.

See [Large data](data-table-data.md) for long lists, data from a server and CSV.

## Properties

`DataTable` also takes the properties of [Table](../components/data/table.md). Their list is the second one
below. A column also takes the properties of a column of `Table`, in the fourth list.

TypeScript knows the keys of your columns, so a wrong key is an error in your editor. `Keys<Columns>` is one of
these keys, and `FiltersOf<Columns>` is a list of `ColumnFilter`.

[DataTableProps](../../../packages/table/src/data-table.tsx#DataTableProps)

[TableProps](../../../packages/ui/src/components/table.tsx#TableProps)

[DataColumn](../../../packages/table/src/types.ts#DataColumn)

[Column](../../../packages/ui/src/components/table.tsx#Column)

[RowAction](../../../packages/table/src/types.ts#RowAction)

[SortedColumn](../../../packages/table/src/types.ts#SortedColumn)

[ColumnFilter](../../../packages/table/src/types.ts#ColumnFilter)

[FilterOption](../../../packages/table/src/types.ts#FilterOption)
