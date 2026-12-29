---
title: Context menu
description: The actions of an area, on a right click or a long press.
order: 751
---

[Actions of a card](../../../examples/context-menu/basic.tsx)

It has the same items as a [Menu](menu.md). Users do not see that an area has a context menu, so give each
action a second place on the screen.

## Open it from the keyboard

Set `tabIndex={0}` on the area. Then the menu key, or `Shift` and `F10`, opens the menu.

## Properties

The ref gives the area. The other attributes go to the list.

[ContextMenuProps](../../../../packages/ui/src/components/context-menu.tsx#ContextMenuProps)
