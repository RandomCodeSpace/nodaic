---
title: Viewer place
description: The content of a page, in which a picture opens in the place of the content and not in a window.
order: 315
---

[Pictures in a page with a sidebar](../../../examples/viewer-place/basic.tsx)

Put it around the content, for example around a conversation in a [Workspace](workspace.md). A
[Lightbox](../data/lightbox.md), a [ProseImage](../text/prose-image.md), an [ImageStrip](../data/image-strip.md)
and a [diagram](../../mermaid.md) in it open there. Without it, they open a window.

It fills its place, so give that place a height. In a flex row or column, it takes the space that is left. The content scrolls in it, and keeps its place of reading while a picture is
open. What is beside it, for example the sidebar, stays in use.

## Put a conversation in it

A [Conversation](../../chat/conversation-from-data.md) needs no box around it. It gets the height of the place and scrolls in itself, so only the
entries near the view are in the page.

[A conversation with pictures](../../../examples/viewer-place/conversation.tsx)

A part of your own can do the same with `block-size: 100%` and `overflow: auto`. The place scrolls all other content. Put a head
that stays in view above the `ViewerPlace`, and not in it.

## Know what a phone shows

In a window of less than 30rem, the picture covers all. The head is one line with the name, the buttons for the next and the
previous picture, and the close button. The buttons for the zoom and the file stand below the picture. `foot` is not
there.

## Say what the picture is

`fileName`, `facts`, `original` and `download` of a picture are for the head. The size in pixels stands before the `facts`.
Without `fileName`, the title is the `alt`. A browser saves a file with `download` only if it comes from the same site.

## Keep a line at the foot

`foot` is a line of your application below the picture, for example a field for a message. It is in the page only while a
picture is open, so keep its text in your application. On a phone, it is not there.

## Use the keyboard

| Key | What it does |
| --- | --- |
| `+`, `-` | Zoom |
| `0` | Shows all of the picture |
| Arrow keys | Show the next or the previous picture. If the picture is larger than the place, they move it |
| Escape | Closes it, but not from a field with a text |

The wheel moves a picture that is larger than the place. With Control or Command, it zooms, and two fingers do too. After the
closing, the focus goes back to what opened the picture.

## Close it with Back

The Back button of the browser closes the picture and stays at the page, also on a phone and without a `BackProvider`. All
pictures of one visit have one entry in the history. A picture that opens in a window, without a `ViewerPlace`, does the
same.

## Know what a slow network shows

The code of the view loads with the first press. After 300 ms, the pressed control shows that it waits. A key, a step of the wheel or
a press at a different place ends the wait, and then the picture does not open. If the code does not come, the control says it.

If a picture does not load, its place says it, with a button that tries it again.

## Properties

`ViewerPlace` also accepts the attributes of a `div`.

[ViewerPlaceProps](../../../../packages/ui/src/components/viewer-place.tsx#ViewerPlaceProps)
