---
title: Popover
description: A small panel beside the button that opens it.
order: 755
---

[Settings of notices](../../../examples/popover/basic.tsx)

Use it for a few controls or a short text that belong to one button. For actions, use a [Menu](menu.md). For
a few words about a control, use a [Tooltip](tooltip.md).

## Name it

`title` is necessary. Set `hideTitle` to keep it for a screen reader only.

## Close it

`Escape`, the button and a press outside close it. To refuse the closing, to wait for its end, or to move the focus,
see [Open and close](open-and-close.md).

## Properties

The other attributes go to the panel.

[PopoverProps](../../../../packages/ui/src/components/popover.tsx#PopoverProps)
