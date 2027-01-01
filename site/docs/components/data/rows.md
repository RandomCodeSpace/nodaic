---
title: Rows
description: A long list from data, for example threads, files or runs. It draws only what is near the view.
order: 505
---

[Threads](../../../examples/rows/basic.tsx)

You give data, and the list does the rest: it scrolls, it has the keys, one menu, one toolbar and one tooltip for all rows. A
new array with the same content draws nothing, and a change of one row draws only this row. So your application needs no
`memo` and no list of its own.

It needs a place with a height, or [`fits`](#make-a-short-list). If each row has its own elements in it, use [Row](row.md) in a `RowList`. If a person takes a
value from the list, use a [Choice list](choice-list.md).

## Say what a row shows

Only `id` and `title` are necessary. With a `detail` or a `state`, the row has two lines. Nothing changes the height of a row
later.

| Property | Place |
| --- | --- |
| `tile` | At the start: what the row belongs to |
| `point` | At the start, in place of a tile: a small point in the color of its `tone` |
| `state` | The second line: a point in the color of the `tone`, and why it is so |
| `detail` | The second line of a row without a state: quiet words |
| `end`, `since` | At the end of the first line: a word, or how long ago |
| `meter`, `signs` | At the end of the second line: how far it is, and small icons |

Give the reason as the `text` of a state, for example the question that waits, and the state itself as its `label`. The row
shows the reason, and a screen reader says both. `more` are quiet words after it. If the row does not say what
its `tile` is, give the tile a `label`: it is a tooltip, and a screen reader says it.

The point stands still, so a list with much work costs the same as one without work. `since` changes by itself, at most one
time in a minute. The words of the `signs` are in one tooltip.

The `label` of a `point` says what its color says, in a tooltip and for a screen reader. In such a row, the state has no second point.

`strong` is for a row that is new or waits for the person.

## Open a row

`onOpen` gets the `id` of the row. With `href`, the row is a link, and a person can open it in a new tab. `current` is the row
that is open now. If it is below a closed row, the closed one shows it.

With `followCurrent`, the current row comes into view by itself, at the start and each time it changes. It is there in the first
picture. If a person then goes away from it, the list stays where the person is.

## Open a row in its place

[Checks with their result](../../../examples/rows/open.tsx)

Give `contentOf` in place of `onOpen`. A press then makes the row a light card with your content below its line, and all other
rows keep their order. The list asks for the content of the open rows only, so a closed row costs nothing.

One row is open at a time. With `multiple`, each row opens and closes on its own. The list keeps what is open, or your
application does it with `opened` and `onOpenedChange`. So a link in one card can open a different row.

What opens comes into view with the smallest scroll of the list. Escape closes the card, and the focus goes back to its row.
The content goes away with the card. If a person can type in it, keep the text in your application.
If a field in the card must keep its words, handle Escape there and call `preventDefault`. A row with `rows` below it still
opens these, and a row with an `href` is still a link.

## Let the rows go on over the page

[A list over the page](../../../examples/rows/wide.tsx)

A list beside the content can also be the page itself. Give `wide` the width that the list has in its column, in pixels. Then each
row goes on to the right of it, with the `wide` words of the row, its buttons, and a few words at the end. A press anywhere on the row
opens it.

To open a row, take `wide` away, make the list as narrow as before, and put your content beside it. The first part of each row stays at
its place, with the scroll and the focus of the list.

| Property | Place |
| --- | --- |
| `wide.lines` of a row | One or two lines. A line that is alone can use the place of both. A row in a card shows the first one |
| `buttonsOf` | Up to two buttons. `onAction` gets the `value` and the `id`. Give a text in place of them for the answer, for example "Allowed once" |
| `meter` of a row | At the place of the buttons, if the row has none |
| `wide.end` of a row | One or two lines at the end of the page |

A line is a text, or a list of texts and parts. A part can have a `tone`, and be `strong` or `code`. Write the spaces between the parts
yourself. The list asks `buttonsOf` only for the rows near the view, and draws a row again only if its data or its buttons changed.
A button that is `off` says why.

In a place with less than 912 px, for example on a phone, all words of a row that waits for the person stand below its title, and its
buttons below them. This is a row with buttons, or with a `state` of the tone `attention`. A row with a different `state` shows its
first line of words in the place of the state, with its marks at the end. All other rows look the same as without `wide`.

## Put a band at the foot

[Rows of a different kind at the foot](../../../examples/rows/band.tsx)

`RowsBand` is for a few rows that are not part of the list, for example what comes next. Give it the same `wide` as the list, and put
it beside the narrow part. Then the title, `beside` and `end` of its rows stand in the columns of the list. In a narrow place, `beside` and
`end` go below the title. If a word is cut, a tooltip has all words of the row. With `onOpenAll`, the `label` is a button, for example to
open the page with all rows of this kind.

Each row is one press: a link with an `href`, or else a button. The band has no menu, and Tab goes to each row, so use it for a few
rows only.

## Open a part below a row

[A question about a row](../../../examples/rows/question.tsx)

With `contentOf` **and** `onOpen`, a press on a row still opens your page. Only your application opens the content below the row, with
`opened`. Use it for a question after a press on a button of the row. The focus goes to the content, and Escape closes it and gives the
focus back to the button.

In a list with `wide`, the first element of the content stands below the words, and the second one below the buttons.

## Mark the words of a search

[A list with a search](../../../examples/rows/search.tsx)

`marks` puts a line below these words in the titles, the second lines and the `wide` words. Capitals do not count. The marks are
no elements, so a search costs nothing for each hit. A browser without the
[highlights of CSS](https://developer.mozilla.org/docs/Web/API/CSS_Custom_Highlight_API) shows none, so also filter the rows.

## Put rows into groups

[Sections and cards](../../../examples/rows/cards.tsx)

`sections` have a title. With `folds`, a press on the title closes the section. With `look: 'tray'`, its rows lie on a quiet
ground, for example the ones that the person pinned.

A section can have a `count` at the end of its title. Give it a `countTone` if it says that rows wait for the person or work now.

[A group as a card](../../../examples/rows/group.tsx)

With `look: 'card'`, the section is one card for a thing with a name, for example a group. It has a line between its rows, and a row
without a second line is only 36 px high, or 44 px for a finger. Use a `point` in these rows. The `icon` of the title becomes the arrow
under the pointer and with the focus. Rows without a title can stand between two cards: give them a section with an empty `title`.

`action` puts your own button at the end of a title, for example a `Menu`. A press on it does not close the section. The list stays one stop
of the Tab key: Tab goes from the title to its button. If the section does not fold, Tab comes to the button from its rows, with Shift.
A section needs a title for it.

A row can have `rows` below it. With `cards`, it is a card together with them, and it is open at first. Without `cards`, the
rows below it are a tree that is closed at first. `open` changes this for one row.

In a card, each row below the head has one line. The point of its state stands before the title, and the reason beside it. The
arrow of an open card comes with the pointer or the focus. A closed card, and a finger, have it always.

## Add actions

`actions` is a function, and the list asks it only when somebody wants to do something. All actions are in the menu of the
row: with a right click, a long press or the key for the menu. An action with an `icon` and `inRow` is also a small button in
the row while the pointer or the focus is there. Use `inRow` for one or two actions only: the buttons lie over the end of the
title if they need more room than the time. If no action has it, the row has a button for the menu.

In the menu, `group` puts a line above an action, `detail` is a second line, and `hint` has quiet words at the end. An action
with `items` opens a second list. With `href`, it is a link. If an action moves the focus itself, for example to a field, give
it `movesFocus`. If a row with the focus goes away, also through one of its own actions, the next row gets the focus.

## Take a row away, with Undo

[A row that leaves](../../../examples/rows/leave.tsx)

When an action takes a row away, call `leave` of the `control` with a word for what happened, before the row goes. The row then keeps its place
and its height, with its name and "Undo". So no other row comes under the pointer, and a second click cannot hit the wrong one.
Give the list its new rows as always, at once or when the server answers.

The place goes away after 8 seconds, but not while the pointer is in the list or while the keyboard is on "Undo". `onUndo`
brings the row back in your data. The focus goes to "Undo", and after it to the row. If the row comes back at a different place, the list brings it into view and lights it.
`onEnd` runs when the place goes away without "Undo".

## Say more about a row

A title that is cut has a tooltip with all of it. For more facts, give `tipOf`. The list asks it only when the tooltip opens,
and with the keyboard, the facts describe the row for a screen reader. In a list with `wide`, the pointer gets them only over the part of the row
in the list, and not over the words beside it. A finger does not get them, so do not put something there
that a person must know.

## Give a new name

With `rename`, F2 or a double click puts a field into the place of the title. `onRename` gets `''` if the person took the name
away, so keep the old name for it, or use one of your own. To start it from the menu, call `rename` of the `control`.

## Keep what is open yourself

The list keeps what a person opens and closes. If your application must know it, give `onFold`. Then the list shows only what
`open` of each row and section says, so change your data in `onFold`.

## Make a short list

Without a height, a list with `fits` is as high as its rows. Give it a class with a `max-block-size`, and it scrolls after that.
So a second short list can stand below another one.

In a [`PanePage`](../layout/pane.md) with other parts below it, it needs no class. A list with more than three rows keeps at
least 160 px, and then the page scrolls.

## Keep the place

While a person uses the list, and for ten seconds after that, the rows and the sections that are there keep their order. A new row
comes in at its place, and a row that is gone goes away at once. So no row moves away from the pointer.

A row that your data has in a different section now also stays where it was. Its title stays too, if it was the last row there. But a row that
joins or leaves a card or a tray goes there at once, because a person often does this, and must see it. The same is true for a
row that you take away with `leave`.

With a name in `memory`, the list keeps its place, and what is open, until the next visit. `goTo` of the `control` brings a
row into view.

## Use the keyboard

The list is one stop of the Tab key. The arrow keys, Home and End go through it. Left and right close and open a row, or what is below
it. Letters go to the row that starts with them. Tab goes to the small buttons of the row, to the ones beside a wide row, and to the `action` of a
title.

## Properties

`Rows` also accepts the attributes of a `div`.

[RowsProps](../../../../packages/ui/src/components/rows.tsx#RowsProps)

[RowsRename](../../../../packages/ui/src/components/rows.tsx#RowsRename)

[RowsControl](../../../../packages/ui/src/components/rows.tsx#RowsControl)

[RowLeave](../../../../packages/ui/src/components/rows-left.tsx#RowLeave)

[RowSection](../../../../packages/ui/src/components/rows-plan.ts#RowSection)

[RowItem](../../../../packages/ui/src/components/rows-plan.ts#RowItem)

[RowPoint](../../../../packages/ui/src/components/rows-plan.ts#RowPoint)

[RowState](../../../../packages/ui/src/components/rows-plan.ts#RowState)

[RowWide](../../../../packages/ui/src/components/rows-plan.ts#RowWide)

[RowWords](../../../../packages/ui/src/components/rows-plan.ts#RowWords)

[RowButton](../../../../packages/ui/src/components/rows-wide.tsx#RowButton)

[RowsBandProps](../../../../packages/ui/src/components/rows-band.tsx#RowsBandProps)

[RowsBandItem](../../../../packages/ui/src/components/rows-band.tsx#RowsBandItem)

[ItemAction](../../../../packages/ui/src/components/row-tools.tsx#ItemAction)
