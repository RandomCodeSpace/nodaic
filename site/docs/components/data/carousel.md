---
title: Carousel
description: Shows one part of a set at a time.
order: 510
---

[Three tips](../../../examples/carousel/basic.tsx)

Use it for a few parts that the user can skip, for example tips or pictures. If the user must see all
parts, show them one below the other. For large pictures, use a [Lightbox](lightbox.md).

## Keep the slide

Set `value` and `onValueChange`. Slide numbers start at zero.

[A tour of a report](../../../examples/carousel/controlled.tsx)

## Name the carousel

`label` is necessary. The buttons and the arrow keys change the slide. The slides never move by
themselves. Give each slide a `key`.

## Properties

The carousel also accepts the attributes of a `section`.

[CarouselProps](../../../../packages/ui/src/components/carousel.tsx#CarouselProps)
