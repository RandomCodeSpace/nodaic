---
title: Context menu
description: The actions of an area, on a right click or a long press.
order: 751
---

[Actions of a card](../../../examples/context-menu/basic.tsx)

It has the same items as a [Menu](menu.md). Users do not see that an area has a context menu, so give each
action a second place on the screen.

For many areas with the same items, for example the rows of a list, use one [Shared menu](shared-menu.md).

## Open it from the keyboard

Set `tabIndex={0}` on the area. Then the menu key, or `Shift` and `F10`, opens the menu at the area. A
[Row](../data/row.md) that is a button or a link needs nothing. Its context menu is for the complete row, with its actions.

## Use it with a finger

A long press opens the menu, and does not press what is below the finger. In a text field, the browser shows its own menu,
because the user can paste with it.

## Close it from your code

Set `open` to `false`. Only a press of the user opens the menu, because the press gives it its place. See
[Open and close](open-and-close.md).

## Properties

The ref gives the area. The other attributes go to the list.

[ContextMenuProps](../../../../packages/ui/src/components/context-menu.tsx#ContextMenuProps)
