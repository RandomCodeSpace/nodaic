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

## Show what runs in a list

A dot always stands still. With `tone="work"`, it has the form, the size and the color of a small
[Spinner](../feedback/spinner.md). Use it in a list, a count or a step, where many things can run at the same time. Then a
page with 60 agents costs the same as a page with one.

## Name a dot that is alone

Set `label` when no text says the state. Color is never the only sign.

## Show whose state it is

`StateIcon` is an icon with a point at its lower corner. Use it in a list of things that work at the same time, for example
agents. The point stands still, also with the tone `work`, so many of them cost nothing.

[Icons with a state](../../../examples/dot/icons.tsx)

The point keeps a small space to the icon in a row that is chosen or has the pointer, too.

## Properties

The dot also accepts the attributes of a `span`.

[DotProps](../../../../packages/ui/src/components/dot.tsx#DotProps)

`StateIcon` accepts them too.

[StateIconProps](../../../../packages/ui/src/components/state-icon.tsx#StateIconProps)
