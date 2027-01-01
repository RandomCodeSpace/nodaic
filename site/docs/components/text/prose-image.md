---
title: Prose image
description: A picture in a long text that keeps its place and opens large.
order: 410
---

[A picture that is there, and one that is not](../../../examples/prose-image/basic.tsx)

Use it in a [Prose](prose.md). A press shows the picture in a [Lightbox](../data/lightbox.md). If the picture cannot
load, the box stays and shows the `alt` text. The press stays too, because the original can still be there. For a screen
reader, the name of the button then says that the image could not be shown.

## Reserve the space

Give the size of the picture as `width` and `height`. Then the text below does not move when the picture comes. Without
a size, its place has a fixed form until the picture is there, and then the form of the picture. If the page shows the same
address again, its place is correct at once.

A picture never becomes larger than its size, and never wider than the text:

- An icon or a badge, at most 40 px high, stays in its line of text.
- A high picture is at most 480 px high.
- A picture that is more than three times as high as wide would then be a strip. So its start shows, and the press shows all
  of it.

## Use it with Markdown

If a library makes React elements from your Markdown, give it this component for the element `img`.

## Use a picture from a foreign address

The attributes of an `img` go to the picture: `referrerPolicy`, `crossOrigin`, `loading`, `decoding`, `fetchPriority`,
`srcSet`, `sizes`, `onLoad` and `onError`. For a foreign address, `referrerPolicy="no-referrer"` does not tell it which page
shows the picture. Without the property, the picture loads only when it comes near the window.

## Show a small picture

With `size="small"`, the picture is complete and in its own form, at most 7.5 rem high and 16 rem wide. It never becomes larger
than it is. Use it for a picture that a person sent, for example a screenshot: a person can still see what it is.

- Give `width` and `height`. Then its place has the correct form from the start. Without them, the place is 7.5 rem high until
  the picture is there, and a lower picture moves the text below it one time.
- For some thumbnails in one line, use an [Image strip](../data/image-strip.md). They all have one height, so the sides of a
  very wide picture are cut.

[Small pictures of a message](../../../examples/prose-image/small.tsx)

## Properties

`ProseImage` also accepts the attributes of a `button`.

[ProseImageProps](../../../../packages/ui/src/components/prose-image.tsx#ProseImageProps)
