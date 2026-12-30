---
title: Image strip
description: Small pictures in one line, which open large.
order: 512
---

[Pictures of a run](../../../examples/image-strip/basic.tsx)

All pictures have the same height. If there is not enough room, the line scrolls to the side, and a soft edge shows that there
is more. The page never becomes wider.

A press shows a picture in a [Lightbox](lightbox.md), with the others before and after it. At the end, the focus goes to the
picture that the person looked at last.

The sides of a very wide picture are cut. For pictures that must be complete, for example the ones that a person sent, use a
[Prose image](../text/prose-image.md) with `size="small"`. For one picture in a text, use a Prose image too. To show one large part after the other, use a
[Carousel](carousel.md).

## Reserve the form

Give the size of each picture as `width` and `height`. Then a thumbnail has the form of its picture before it comes. Without a
size, all thumbnails have the same form, and the edges of a picture can be cut.

## Use pictures from a foreign address

Each entry takes the attributes of an `img`, for example `referrerPolicy="no-referrer"`. The large view uses `referrerPolicy`,
`crossOrigin` and `srcSet` too.

## Properties

`ImageStrip` also accepts the attributes of a `ul`.

[ImageStripProps](../../../../packages/ui/src/components/image-strip.tsx#ImageStripProps)

[StripImage](../../../../packages/ui/src/components/image-strip.tsx#StripImage)
