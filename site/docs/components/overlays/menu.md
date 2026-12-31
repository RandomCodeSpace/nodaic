---
title: Menu
description: A list of actions that a button opens.
order: 750
---

[Actions of a run](../../../examples/menu/basic.tsx)

Use it for the actions of one object. For the pages of a site, use [Nav](../navigation/nav.md). To choose a
value in a form, use a [Select](../forms/select.md). For a choice with values of its own, use a
[Choice menu](choice-menu.md).

## Say more about an item

`icon` is before the text, and `detail` is a second line. `hint` is a short quiet text at the end, for example a count or
the keys that do the same. The menu only shows these keys. Your application listens for them. `end` is a mark, for example
a [Dot](../data/dot.md).

If an item is off, say why with `reason`. If the next items have the same reason, it shows one time, after the last one.

[Items with more to say](../../../examples/menu/details.tsx)

## Give an item a tone

`tone="danger"` is for an action that causes a loss. Say the loss in the text, and then ask with a
[Confirm dialog](confirm-dialog.md). `tone="attention"` is for something that waits for the user.

## Keep choices in a menu

Use `MenuCheckboxItem` to turn one setting on or off. The menu stays open. With `mark="switch"`, it shows a switch.

Use `MenuRadioGroup` to choose one of a few. A menu that starts with it opens at the present choice, so `Enter` keeps this
choice. With `closeOnChoice`, a choice closes the menu.

A closed menu keeps no state. So keep the values in your application, or an item starts with its default value each time.

[Settings of a view](../../../examples/menu/choices.tsx)

## Compare the choices

`columns` gives a `MenuRadioGroup` one to three columns, and `cells` the values of an option, for example a price. The values
stand on the line of the label, and the detail has the complete width below them. A quiet word stands in the place of a value
that is not known. `columnsNote` says the unit one time for all.

[Computers with their prices](../../../examples/menu/columns.tsx)

## Put a control in a menu

`MenuContent` has a title and a control, for example a small [Segmented](../forms/segmented.md) or a
[Slider](../forms/slider.md). A [Stop track](../forms/stop-track.md) has its own title, so it needs no `MenuContent`.

[The size of a text](../../../examples/menu/content.tsx)

With `labelPlace="beside"`, the name and a small control are in one line.

## Keep the last part in view

Put the last items of a long menu in a `MenuFoot`. They stay in view while the other items scroll.

[A long list with two settings below it](../../../examples/menu/foot.tsx)

## Group the items

`MenuGroup` puts a title above its items. `MenuSubmenu` opens a second list. It opens when the mouse is over it, after a
press, and with the arrow key to its side. On a phone it opens below its row, or in the sheet of
the menu. Use one level only.

[A submenu](../../../examples/menu/submenu.tsx)

## Make a large menu a sheet on a phone

A menu with many items or with groups covers a phone, and it is not clear how to close it. With `phone="sheet"` and a
`title`, it is a sheet at the bottom there, with a close button. The sheet looks like a [Dialog](dialog.md) or a
[Drawer](drawer.md) on a phone.

[A menu with groups, a track and a submenu](../../../examples/menu/sheet.tsx)

It is a sheet only on a screen that is less than 30 rem wide, and only if a finger is the main pointer. On all other
screens it is the normal menu, without the title. A small menu needs no `phone`. If the first group has the same label
as the title, the sheet shows it one time only.

In the sheet, a submenu takes the place of the list, and has a button to go back. A press on the dark ground, a pull down
on the handle, `Escape` and the Back button of the phone close the sheet. `SharedMenu` and `ContextMenu` have the same two
properties.

## Run an action

`onClick` runs after the menu is closed and the focus is back at the button. If the action moves the focus itself, set
`movesFocus`. Then the focus goes only to the new place.

[An action that shows a field](../../../examples/menu/focus.tsx)

With `href`, an item is a link. A person can open it in a new tab or copy its address. With `download`, the browser saves
the file.

## Choose the place and the width

`side` puts the menu above or below the button, and `align` at its start or its end. Without room, the menu goes to the other
side. If its content becomes longer, the menu scrolls and does not cover its button.

A button in a field has words of the user above it. Give the field as `anchor`. Then the menu stands 6 px outside of the
field, at its edges, and never covers it. Without enough room, the menu scrolls.

[A menu outside of its field](../../../examples/menu/anchor.tsx)

To change the width, give a `className` with a layout class. As a sheet on a phone, the menu always has the complete width.

## Use many menus

A closed menu has nothing in the page. If the children are a function, their elements are made only when the menu opens. For the
rows of a long list, use one [Shared menu](shared-menu.md).

The code of an open menu is not in the first load of a page. It loads when the page has time, or when the pointer or the focus
comes near a menu. A press before that opens the menu as soon as the code is there. The button has `aria-busy` after 300 ms.

A key, a text, a step of the wheel or a press at a different place in this time means that the person does something else. Then the menu does not
open, and it takes no key. A context menu also does not open if its row moved, for example with a scroll of the list. For a
menu with `open` or `defaultOpen`, `onOpenChange` then gets `false`.

If the code does not load, for example without a network, the button says it in a few words, and the next press tries again.
A right click then shows the menu of the browser until the code is there.

## Use the keyboard

| Key | What it does |
| --- | --- |
| Enter, Space, Down | Opens the menu at its first item |
| Up | Opens the menu at its last item |
| Up, Down, Home, End | Go to a different item or control |
| Right, Left | Open and close a submenu, or change a control |
| A letter | Goes to the next item that starts with it |
| Escape | Closes the last list that is open |
| Tab | Closes the menu, and goes on from the button |

The page does not get a key that the menu uses.

## Close it

To refuse the closing, to wait for its end, or to close the menu from your code, see [Open and close](open-and-close.md).

## Properties

The other attributes of each part go to its element in the list. The other attributes of `MenuSubmenu` go to its list.

[MenuProps](../../../../packages/ui/src/components/menu.tsx#MenuProps)

[MenuItemProps](../../../../packages/ui/src/components/menu.tsx#MenuItemProps)

[MenuCheckboxItemProps](../../../../packages/ui/src/components/menu.tsx#MenuCheckboxItemProps)

[MenuRadioGroupProps](../../../../packages/ui/src/components/menu.tsx#MenuRadioGroupProps)

[MenuContentProps](../../../../packages/ui/src/components/menu.tsx#MenuContentProps)

[MenuGroupProps](../../../../packages/ui/src/components/menu.tsx#MenuGroupProps)

[MenuSubmenuProps](../../../../packages/ui/src/components/menu.tsx#MenuSubmenuProps)
