---
title: Shared menu
description: One menu for many buttons and areas, for example for the rows of a list.
order: 751
---

[A list with one menu](../../../examples/shared-menu/basic.tsx)

Use it if each row of a list has the same menu. The list has the menu one time, so a long list stays fast. For one
button, use a [Menu](menu.md).

## Join it with the rows

1. Call `useMenu` in the component that has the list.
2. Give each button the properties from `menu.button(key)`.
3. Give each area the properties from `menu.area(key)`. A right click, a long press and the menu key then open the same menu.
4. Put one `SharedMenu` beside the list. Its child is a function that gets the key and makes the items.

The key is a text, for example the `id` of the row. Find the data of the row with it, so that the open menu always shows the
present data. TypeScript knows the keys if you write their type: `useMenu<RunId>()`.

A [Row](../data/row.md) takes `menu.area(key)`, and an entry of its `actions` takes `menu.button(key)`.

## Close it from your code

Only a press opens the menu, because the press gives it its place and its key. `open` and `onOpenChange` work as in a
[Context menu](context-menu.md).

## Properties

The items are those of a [Menu](menu.md). `side` and `align` are for a button. After a right click, the menu is at the mouse.

[SharedMenuProps](../../../../packages/ui/src/components/shared-menu.tsx#SharedMenuProps)

The result of `useMenu`:

[MenuLink](../../../../packages/ui/src/components/shared-menu.tsx#MenuLink)
