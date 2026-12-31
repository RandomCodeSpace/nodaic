---
title: Dot
description: A state as a small mark.
order: 509
---

[A service that runs](../../../examples/dot/basic.tsx)

Use it where a [Tag](tag.md) is too large, for example in a navigation.

## Put it beside a text

If the text says the state, leave out `label`. Then a screen reader does not say it two times.

[Dots in a list](../../../examples/dot/list.tsx)

For work that runs now, use a [Spinner](../feedback/spinner.md). A dot always stands still.

## Name a dot that is alone

Set `label` when no text says the state. Color is never the only sign.

## Properties

The dot also accepts the attributes of a `span`.

[DotProps](../../../../packages/ui/src/components/dot.tsx#DotProps)
