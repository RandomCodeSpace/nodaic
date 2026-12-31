---
title: Answer table
description: A table in a long text that can sort, filter and group its rows, for example in the answer of an assistant.
order: 1002
---

`AnswerTable` is a card in the text, with a band for the heads. It looks the same as a `ProseTable` with `boxed` in a
[Prose](../components/text/prose.md). Move the pointer to a head, and its button shows. The menu sorts, filters and groups the rows, and copies the table.

[Files in an answer](../../examples/answer-table/basic.tsx)

It is in the package `@nodaic/table`, with an entry and a style file of its own. Load the styles after the
[styles of `@nodaic/ui`](../start.md).

```ts
import { AnswerTable } from '@nodaic/table/answer';
import '@nodaic/table/answer.css';
```

For a page that is about its records, use a [Data table](data-table.md): it also selects rows, opens details and loads
data from a server. For a few records of your application, use a [Table](../components/data/table.md).

## Give it the cells of a text

`columns` has the heads, and each row is a list of texts. The table finds the kind of each column from all its cells: a
number, a number with a unit, a percentage, a date, a state, a path or a text. So "900 B" comes before "12 KB", and
"item 9" before "item 10". An empty cell, "—" and "n/a" are always last.

Some cells can have no unit or no currency sign. Such a cell has the unit of most other cells, so "900" comes before
"$1,200". A column with two currencies is a text.

The texts can come from a program that you do not trust. They are never HTML. A row can have more or fewer cells than the
head.

A cell can also be an element. Then give the text for the sort, the filter and the copy too:
`{ text: 'src/app.ts', node: <FileLink path="src/app.ts" /> }`.

Set `kind` in a column if you know it, for example `{ header: 'Year', kind: 'text' }`.

## Load it later

Show the text at once with a `ProseTable`, and load `AnswerTable` after it. Each cell has the same place and the same size
in both, so nothing moves.

[A table that loads later](../../examples/answer-table/late.tsx)

This example uses an effect, because `Suspense` of React waits 300 ms before it takes the plain table away, and does not
work in server HTML for this.

Set `boxed` on the `ProseTable`, so it is the same card. A table with more than 12 rows then has the same height from the start. On a touch
screen, a table with 100 rows or more becomes shorter, because it then has pages.

A column of numbers stands at the end in both tables. If you use `align` or `show` in a column, give the cells of the
plain table the same alignment and the same content.
`StateCell` and `PathCell` are in `@nodaic/table/cells`, which is small. Its styles are in `@nodaic/table/cells.css`.

## Show many rows

All columns stay, and a wide table scrolls to the side in its box. More than 12 rows are in a box with a head that stays,
and the bar below it goes to the last row and back. From 100 rows on, the table has pages. On a touch screen, the page scrolls
and not the box.

[Invoices with pages](../../examples/answer-table/many.tsx)

You can add rows while the table is there. The sort, the filter and the place of the reader stay.

## Use rows with fields

Give `rowKey`, and columns with a `value`. `show` draws more than the text:

- `bar`: the share of the largest number, below the number. All rows have the same zero.
- `state`: an icon and a word.
- `path`: a path that goes to the next line only after a "/".

[Runs with bars and states](../../examples/answer-table/fields.tsx)

For rows of texts, `showsOf(heads, rows)` finds the columns that have only states, or only amounts that a person
compares. Below "Severity", "Status" or "Result", also "High", "Low" or "P1" get a color.

For a few rows, `controls={false}` takes the buttons out of the heads.

`current` marks one row, for example the one that a chart shows. With `onCurrentChange`, the first cell of each row is a
button, also if the cell is empty. Do not put a link in this cell. For rows of texts, the key of a row is its place, and the first one is 0.

## Copy

The copy of a few selected cells keeps the columns, in a spreadsheet and in a text. The menu copies all rows that pass the
filters. In the copy for a spreadsheet, a cell that starts as a formula gets an apostrophe before it.

## Use the keyboard

The heads are one stop for the Tab key. The left and right arrow keys, Home and End go to the other heads, and Enter or the
down arrow key opens the menu. A box that scrolls is a stop too.

## Name the table

`caption` is the name for a screen reader, also of the box that scrolls. The first cell names its row. A screen reader also
says a new sort, a new filter and a new page.

## Properties

`AnswerTable` also takes the attributes of a `table`. `TableTranslation` of `@nodaic/table` translates its texts.
`locale` is the language of the numbers and of the order.

[AnswerColumn](../../../packages/table/src/answer/types.ts#AnswerColumn)

[AnswerHeadOptions](../../../packages/table/src/answer/types.ts#AnswerHeadOptions)

[AnswerElement](../../../packages/table/src/answer/types.ts#AnswerElement)

[StateCellProps](../../../packages/table/src/cell-parts.tsx#StateCellProps)

[PathCellProps](../../../packages/table/src/cell-parts.tsx#PathCellProps)
