---
title: Lightbox
description: A button that shows pictures over the page, with zoom.
order: 511
---

[Pictures of a release](../../../examples/lightbox/basic.tsx)

Use it when the user must see a picture larger than the page shows it. For a few parts in the page, use a
[Carousel](carousel.md).

## Start at a picture

Set `defaultValue`, or keep the picture with `value` and `onValueChange`.

[A button that opens the second picture](../../../examples/lightbox/start.tsx)

## Describe each picture

Each image needs an `alt` text. `label` is the name of the button and of the dialog. The arrow keys change
the picture, the plus and minus keys zoom, and Escape closes. The Back button of the browser closes it too, without a
`BackProvider`.

If a picture does not load, the window says it, with a button that tries it again.

## Open a picture in the page

In a [ViewerPlace](../layout/viewer-place.md), the same button opens the picture in the place of the content, with its name and
facts in a head.

## Properties

The button also accepts the attributes of a `button`.

[LightboxProps](../../../../packages/ui/src/components/lightbox.tsx#LightboxProps)
