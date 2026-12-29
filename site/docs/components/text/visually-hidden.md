---
title: Visually hidden
description: Text that only a screen reader gets.
order: 407
---

[A name for a short mark](../../../examples/visually-hidden/basic.tsx)

Use it when the screen shows the meaning without words, but a screen reader needs words. For an icon
button, use `IconButton` with its `label` instead.

## Say more than the screen

Add the context that a sighted user gets from the place of a part.

[A link with a longer name](../../../examples/visually-hidden/link.tsx)

## Do not hide a control

The component is only for text. A hidden button or link stays a stop for the Tab key, and nobody sees the
focus.

## Properties

`VisuallyHidden` has no properties of its own. It accepts the attributes of a `span`.
