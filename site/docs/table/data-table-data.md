---
title: Large data
description: Show long lists, load rows from a server and export them as CSV.
order: 1001
---

[Ten thousand files](../../examples/data-table/long.tsx)

This page is about the [Data table](data-table.md). Its properties are there.

## Show a long list

Leave out `pageSize`. The table is then one list that scrolls, and it draws only the rows that you see. The
server HTML has the first rows.

If the user must find a row again later, use pages: set `pageSize`. To let the user change it,
set `defaultPageSize` and `pageSizes`.

## Load from a server

Set `loading` while you wait, and `error` with `onRetry` when the request fails.

[Rows that load](../../examples/data-table/load.tsx)

The table searches, filters, sorts and pages the rows that you give it. If there are too many rows for the
browser, let the server do this.

## Show one page from a server

Set `total`, the number of rows that the server found. `rows` is then only one page. The table shows these rows
as they are, and reports each change of the search, the filters, the sort and the page.

[Runs on a server](../../examples/data-table/server.tsx)

- **Keep the old rows** while you wait, and set `loading`. Then nothing jumps.
- **Cancel the old request** when a new one starts. Otherwise a slow old answer can replace a new one. If each
  request costs much, also wait a moment after the last key of a search.
- **Go to the first page** with a new search, filter or sort. The table asks for it with `onPageChange`. It also
  asks for the last page if the page of the user is no longer there.
- **Say what the server can do**: set `sortable` on each column that it can sort, and `options` for a filter with
  choices.

A selection keeps its keys on all pages. The checkbox in the head selects only the rows of the page.

## Export as CSV

Set `exportName` for an export button. The file has the rows that pass the filters, in the shown columns that
have a `value`. A cell that looks like a formula gets an apostrophe, so that a spreadsheet does not run it.
`toCsv` makes the same text without a button, and `saveCsv` saves it.

With `total`, the table does not have all rows. Set `onExport`, and make the file there.

[A button and a preview](../../examples/data-table/export.tsx)

## Say what happens

The status below the table says how many rows there are, and "Loading". Put in `error` what went wrong and
what the user can do.
