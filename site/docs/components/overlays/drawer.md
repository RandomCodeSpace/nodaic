---
title: Drawer
description: A panel at the side of the page. It is at the bottom on a narrow screen.
order: 754
---

[Filters of a list](../../../examples/drawer/basic.tsx)

Use it for filters, settings or details that belong to the page below. It works as a [Dialog](dialog.md):
the focus stays in it until it closes. For the navigation of an application, use a
[Shell](../layout/shell.md). For the details of one row in a list, use a [Reader](reader.md).

## On a phone

The drawer is at the bottom and at most 85% as high as the window. A pull down at its handle or its title closes it.

## Close it

To refuse the closing, to wait for its end, or to move the focus, see [Open and close](open-and-close.md).

A press outside never closes it while it has text that is not saved, see [Keep the text of the user](open-and-close.md#keep-the-text-of-the-user).

## Properties

The other attributes go to the panel.

[DrawerProps](../../../../packages/ui/src/components/dialog-frame.tsx#DialogFrameProps)
