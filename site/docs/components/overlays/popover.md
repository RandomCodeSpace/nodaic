---
title: Popover
description: A small panel beside a button, a different element or a selected text.
order: 755
---

[Settings of notices](../../../examples/popover/basic.tsx)

Use it for a few controls or a short text that belong to one place. For actions, use a [Menu](menu.md). For
a few words about a control, use a [Tooltip](tooltip.md).

## Name it

A popover needs one name: a `title`, or an `aria-label` for a screen reader only. Set `hideTitle` to keep the title for a
screen reader. `description` is a line below the title, and `aside` is something small at the end of the head, for example
a count.

## Choose the side

`side` can be `top`, `bottom`, `left` or `right`. If there is no room, the popover goes to a different side. It is never
wider or higher than the room in the window. Then its content scrolls, and the title stays.

[A popover at the right](../../../examples/popover/side.tsx)

## Open it with the pointer

Set `openOnHover`, for example for the lists of a narrow rail. The popover opens while the pointer is on the button, and
stays open while the pointer is in it. Change the times with `openDelay` and `closeDelay`, in milliseconds.

[A list at a small button](../../../examples/popover/hover.tsx)

A popover that the pointer opened does not take the focus. A press on the button or in the popover keeps it open, and then
it works as after a press. A finger and the keys open it with a press.

For a preview of a page beside a link, use a [Hover card](../navigation/hover-card.md).

## Put it at a different place

Give `anchor` in place of `trigger`. An anchor is an element or its ref, a rectangle in the window, or a `Range` of a
selected text. Nothing opens this popover but your code, so `open` and `onOpenChange` are necessary.

[A popover at a selected text](../../../examples/popover/selection.tsx)

With a `trigger` too, the button opens the popover, and the popover stands 6 px outside of the anchor. Use it for a button in
a field, so that the popover does not cover the words of the user.

The text stays selected while the popover is open. If the anchor goes away, or if you set it to `null`, the popover keeps
its last place until it is closed.

## Close it

`Escape`, the button and a press outside close it. A press on the anchor also closes it, and your code does not get this
press. So the `onClick` of the anchor can always open the popover. To refuse the closing, to wait for its end, or to move the focus, see [Open and close](open-and-close.md).

A press outside never closes it while it has text that is not saved, see [Keep the text of the user](open-and-close.md#keep-the-text-of-the-user).

## Properties

The other attributes go to the panel.

[PopoverProps](../../../../packages/ui/src/components/popover.tsx#PopoverProps)
