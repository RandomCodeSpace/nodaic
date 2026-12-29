---
title: Menu
description: A list of actions that a button opens.
order: 750
---

[Actions of a run](../../../examples/menu/basic.tsx)

Use it for the actions of one object. For the pages of a site, use [Nav](../navigation/nav.md). To choose a
value in a form, use a [Select](../forms/select.md).

## Keep choices in a menu

Use `MenuCheckboxItem` to turn one setting on or off. Use `MenuRadioGroup` to choose one of a few.

[Settings of a view](../../../examples/menu/choices.tsx)

## Group the items

`MenuGroup` puts a title above its items. `MenuSubmenu` opens a second list. Use one level only.

[A submenu](../../../examples/menu/submenu.tsx)

## Mark a danger item

Set `danger` on an action that causes a loss, and say the loss in the text. Then ask with a
[Confirm dialog](confirm-dialog.md). The `shortcut` text only shows the keys. Your application listens for them.

## Use the keyboard

The arrow keys move between the items. A letter goes to the next item that starts with it. `Escape` closes
the menu and gives the focus back to the button.

## Close it

To refuse the closing, to wait for its end, or to close the menu from your code, see [Open and close](open-and-close.md).

## Properties

The other attributes of each part go to its element in the list.

[MenuProps](../../../../packages/ui/src/components/menu.tsx#MenuProps)

[MenuItemProps](../../../../packages/ui/src/components/menu.tsx#MenuItemProps)

[MenuCheckboxItemProps](../../../../packages/ui/src/components/menu.tsx#MenuCheckboxItemProps)

[MenuRadioGroupProps](../../../../packages/ui/src/components/menu.tsx#MenuRadioGroupProps)

[MenuGroupProps](../../../../packages/ui/src/components/menu.tsx#MenuGroupProps)

[MenuSubmenuProps](../../../../packages/ui/src/components/menu.tsx#MenuSubmenuProps)
