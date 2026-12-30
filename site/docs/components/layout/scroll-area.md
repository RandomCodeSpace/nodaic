---
title: Scroll area
description: A part with a limited height that scrolls, also with the keyboard.
order: 304
---

[A long list of events](../../../examples/scroll-area/basic.tsx)

Use it for a long part that must not push the rest of the page away. If the list can be short, you can let
the page scroll instead.

## Change the height

The largest height is `16rem`. Change `max-block-size` in your CSS.

[A lower area](../../../examples/scroll-area/height.tsx)

## Scroll a wide part

A part that is wider than the area also scrolls.

[A wide log line](../../../examples/scroll-area/wide.tsx)

## Put it on a different color

The area has the surface of a card. With `fade`, it has no surface. A soft edge and a small arrow say that there is more.

[Notes above a button](../../../examples/scroll-area/fade.tsx)

## Name the area

`label` is necessary. The area is a stop for the Tab key, and the arrow keys scroll it.

## Properties

The area also accepts the attributes of a `section`.

[ScrollAreaProps](../../../../packages/ui/src/components/scroll-area.tsx#ScrollAreaProps)
