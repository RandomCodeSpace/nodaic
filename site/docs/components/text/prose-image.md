---
title: Prose image
description: A picture in a long text that keeps its place and opens large.
order: 410
---

[A picture that is there, and one that is not](../../../examples/prose-image/basic.tsx)

Use it in a [Prose](prose.md). A press shows the picture in a [Lightbox](../data/lightbox.md). If the picture cannot
load, the box stays and shows the `alt` text.

## Reserve the space

Give the size of the picture as `width` and `height`. Then the text below does not move when the picture comes. Without
a size, the picture gets a box with a fixed form.

## Use it with Markdown

If a library makes React elements from your Markdown, give it this component for the element `img`.

## Properties

`ProseImage` also accepts the attributes of a `button`.

[ProseImageProps](../../../../packages/ui/src/components/prose-image.tsx#ProseImageProps)
