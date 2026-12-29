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

If the user must find a row again later, use pages: set `pageSize`, and `pageSizes` to let the user change it.

## Load from a server

Set `loading` while you wait, and `error` with `onRetry` when the request fails.

[Rows that load](../../examples/data-table/load.tsx)

The table searches, filters, sorts and pages the rows that you give it. It does not ask a server for one page.
Load all rows that the user can search.

## Export as CSV

Set `exportName` for an export button. The file has the rows that pass the filters, in the shown columns that
have a `value`. A cell that looks like a formula gets an apostrophe, so that a spreadsheet does not run it.
`toCsv` makes the same text without a button.

[A button and a preview](../../examples/data-table/export.tsx)

## Say what happens

The status below the table says how many rows there are, and "Loading". Put in `error` what went wrong and
what the user can do.
