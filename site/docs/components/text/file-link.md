---
title: File link
description: The name of a file in a line of text, which opens the file.
order: 409
---

[Two files in a sentence](../../../examples/file-link/basic.tsx)

Give the name as `path`, with or without its folder. With `href`, it is a link. Without `href`, it is a button.

The line keeps its height. If there is no room for a long name, the folder goes away first, and then the middle of the
name. The ending always stays. In a cell of a table, the name goes to the next line only after a "/", and the
column gets the room for the name with the number of its line. The number never stands alone. A copy of the text always has
the complete name.

## Show that the file opens

Set `busy` while the file opens. The width stays the same, and a press does nothing. With `missing`, the name is plain
code.

[A file that opens, and a file that is not there](../../../examples/file-link/states.tsx)

An address that can run code, for example `javascript:`, also gives plain code. So you can give an address from a model
to the component.

## Wait for the check of a name

Set `waiting` while nobody knows yet if the file is there. The name has the ground and the size of the link, but the color of
the text, and nothing can press it. When it becomes a link, no word around it moves. If the file is not there, set `missing`.

Give the later address as `href` too, if it becomes a link and not a button. A browser breaks a line around the two in
different ways.

[A name that becomes a link](../../../examples/file-link/waiting.tsx)

## Show only the name

`plain` is a name with nothing to press and without a ground, so it stands in a sentence as a word. It takes the color of the text
around it, and the height of the link. Use it in a [Row](../data/row.md) or in a card that is a button itself. A link in a button
does not work, and it would be a second stop of the Tab key.

[Names in rows](../../../examples/file-link/plain.tsx)

## Open a menu or a card

`FileLink` can be the trigger of a [Menu](../overlays/menu.md) or a [Hover card](../navigation/hover-card.md). It then
shows that the menu is open.

## Name a place in the file

`lines` stands after the name. `label` takes the place of the name, and `note` is a quiet word at the end. If more words
help a person who does not see the page, set `aria-label`, for example "Open src/total.ts at line 25".

[Lines, a label and a note](../../../examples/file-link/words.tsx)

## Properties

`FileLink` also accepts the attributes of its element: an `a`, a `button` or a `code`.

[FileLinkProps](../../../../packages/ui/src/components/file-link.tsx#FileLinkProps)
