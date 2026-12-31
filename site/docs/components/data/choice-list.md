---
title: Choice list
description: Rows of which the user takes one, with the keys of a search field or with its own focus.
order: 512
---

[Results below a search](../../../examples/choice-list/search.tsx)

For a list beside a field that completes a text, use a [Choice popup](../forms/choice-popup.md). For a list of links or
buttons, use a [Row](row.md).

## Use it with a field

Give `field` a ref to the field. The focus stays in the field, and its keys move the highlight.

| Key | What it does |
| --- | --- |
| Up, Down | Move the highlight, also from the last row to the first one |
| Enter | Takes the highlighted row |
| Escape | Calls `onClear` if the field has a text. The next Escape goes to the page |
| Backspace | Calls `onBack` if the field is empty, for example to remove a filter |
| Alt and a digit | With `numbered`, takes one of the first nine rows |

`title` is the line above the rows. A screen reader says it when it changes, for example the number of results.

## Show different kinds of rows

Rows with the same `group` are together, below their title. A row has a `mark`, a `label`, a `detail` and an `end`.
`content` takes the place of the label and the detail, for example for a result with several lines.

[A search window](../../../examples/choice-list/window.tsx)

For commands, use a [Command palette](../navigation/command-palette.md).

## Browse folders

Without `field`, the list has the focus itself. One press selects a row. A double press or a press on the arrow opens it.

[Select a folder](../../../examples/choice-list/folders.tsx)

| Key | What it does |
| --- | --- |
| Up, Down, Home, End | Select a row |
| Letters | Jump to the next name that starts with them |
| Enter | Opens the row, with `onTake` |
| Backspace | Goes one level up, with `onBack` |
| Control or Command with Enter | The user is ready, with `onConfirm` |

The list always has the same height, so a dialog around it does not change its size. Set a different height with
`className`. `newName` shows a field for a new name above the rows.

If the list is the content of a page, a sheet or a dialog, set `plain`. Then it has no box, and its rows are 36 px high.

## Use many rows

All rows are in the page, so the search of the browser finds them. The browser draws only the ones that the user sees.
Give the same array between two renders. Then a list with 1,000 rows is fast.

## Properties

[ChoiceListProps](../../../../packages/ui/src/components/choice-list.tsx#ChoiceListProps)

[Choice](../../../../packages/ui/src/components/choices.tsx#Choice)

[ChoiceNewName](../../../../packages/ui/src/components/choices.tsx#ChoiceNewName)

[ChoiceHint](../../../../packages/ui/src/components/choices.tsx#ChoiceHint)
