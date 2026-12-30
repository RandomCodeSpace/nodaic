---
title: Hover card
description: A link that shows a preview of its page.
order: 705
---

[A preview of a person](../../../examples/hover-card/basic.tsx)

Use it to give a short preview before the user follows a link. For information that all users need, show it
in the page.

## Show a state in the preview

[A preview of a run](../../../examples/hover-card/run.tsx)

## Use it in a sentence

[A link in a text](../../../examples/hover-card/text.tsx)

## Repeat the information on the page

The preview opens with the pointer or the keyboard focus. A touch screen does not show it, and it is not a
place for buttons. For a list or controls, use a [Popover](../overlays/popover.md) with `openOnHover`. Put the same information on the page that the link goes to.

## Know when it opens

`onOpenChange` says when and why the preview opens, for example to load it. See [Open and close](../overlays/open-and-close.md).

## Properties

The link also accepts the attributes of an `a`.

[HoverCardProps](../../../../packages/ui/src/components/hover-card.tsx#HoverCardProps)
