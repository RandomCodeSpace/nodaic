---
title: Row ground
description: The ground of a row with columns of your own, for example a name, a time, a switch and a menu.
order: 507
---

[Keys with a switch and a menu](../../../examples/row-ground/basic.tsx)

`RowGround` gives a row its corner and its color: below the pointer, for a press, and for the chosen row. The columns are yours.
Give them with `className`, for example a grid.

| The row | Use |
| --- | --- |
| Has a name, a mark, a fact and small actions | [Row](row.md) |
| Shows something, with a line between two rows | [List](list.md) |
| Compares many values, and the user sorts them | [Table](table.md) |
| Has columns or controls that fit in none of these | `RowGround` |

## Let the complete row open something

Put the name of the row in one `RowPress`. It is a button, or a link with `href`. A press on each free place of the row goes to
it, and the other controls in the row still take their own press. A person with a keyboard finds the name first, and then the
controls. Do not put two of them in one row.

## Show the state

`chosen` is for the present row. A screen reader hears it too. `off` makes the words pale and takes the color below the pointer
away. It does not turn the controls off: set `disabled` on them, and on the `RowPress`.

## Put it in a list

If the rows are a list, use `as="li"` in a `ul`. The ground is wider than the words. To put the words on the line of the text
above, give the list a negative margin of 0.625rem at both sides, as the example does.

## Properties

`RowGround` also accepts the attributes of a `div`, and `RowPress` those of its element: a `button` or an `a`.

[RowGroundProps](../../../../packages/ui/src/components/row-ground.tsx#RowGroundProps)

[RowPressProps](../../../../packages/ui/src/components/row-ground.tsx#RowPressProps)
