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

## Show that something works

With `busy`, the dot becomes weak and strong. Use it one time in a place. The text beside it must say what works, because
a user can turn movements off.

[A run that works](../../../examples/dot/busy.tsx)

## Name a dot that is alone

Set `label` when no text says the state. Color is never the only sign.

## Properties

The dot also accepts the attributes of a `span`.

[DotProps](../../../../packages/ui/src/components/dot.tsx#DotProps)
