---
title: Show more
description: Cuts long content at a height or after some lines. A button shows the rest.
order: 413
---

[A long letter](../../../examples/show-more/basic.tsx)

Content that is only a little longer than `height` is not cut. If the Tab key goes to a link in the part that nobody sees,
the content opens by itself.

Say in `label` what the button shows, for example "Show the whole letter".

## Show an exact number of lines

With `lines`, a text shows exactly so many lines, without a fade. All paragraphs and lists in it count as one text. A text that has
only so many lines has no button. A picture or a table is no line, so it is cut at the height of so many lines.

[Two lines of a message](../../../examples/show-more/lines.tsx)

`end` is for a few words after the text, for example its time. They are no line of the text. They stand at the end of a single
paragraph, and beside the button if there is one.

## Control it

`open` and `onOpenChange` are for an application that opens the content itself, for example for a hit of a search. `defaultOpen`
opens it at its start.

If the rest of the content loads only when it opens, give `hasMore`. Then there is a button also if the start of it is short.

## Properties

[ShowMoreProps](../../../../packages/ui/src/components/show-more.tsx#ShowMoreProps)
