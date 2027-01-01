---
title: Dialog
description: A window above the page for one short task.
order: 752
---

[Rename a project](../../../examples/dialog/basic.tsx)

Use it for a task that must end before the user goes on. For a yes or no question, use a
[Confirm dialog](confirm-dialog.md). For a long task beside the page, use a [Drawer](drawer.md). For the details of a row
in a list, use a [Reader](reader.md).

On a phone, a dialog is at the bottom of the window, above the keyboard. Its buttons share the width.

## Show a long text

The body scrolls. The title and the actions stay in place, and a fade shows that there is more.

[A list of changes](../../../examples/dialog/long.tsx)

## Choose the size

A dialog is as high as its content. The normal width is `small`, for a question or a few fields. Use `medium` for more of
them, and `large` for a page of its own, for example with cards. A large dialog has nearly the ground of the page, so that
its cards are visible.

## Keep a part above the text

What you give as `before` stays while the text below it scrolls, for example a search field above a list. A
[Reader](reader.md) and a [Drawer](drawer.md) have it too.

[A list with a search field](../../../examples/dialog/find.tsx)

## Show a picture

With the size `content`, the dialog is as wide as its picture. A picture that is larger than the window gets smaller.

[A picture with a size of its own](../../../examples/dialog/small-picture.tsx)

With the size `full`, the dialog takes almost the complete window. Without a `title`, give it an `aria-label`. Then the
picture has all the room.

`shade="strong"` makes the page behind the dialog as dark as behind a [Lightbox](../data/lightbox.md), so that the picture has
the attention.

[A drawing in a large dialog](../../../examples/dialog/picture.tsx)

## Bring your own head

With `header={false}`, the dialog has no title, no padding and no body that scrolls. Its content fills it, and each part of
the content can scroll alone. Use it for settings with a list of pages.

[Settings with a list of pages](../../../examples/dialog/settings.tsx)

The content is a function. It gets the button that closes the dialog. Put this button in your head. If you leave it out,
the dialog shows it over your content, so that the user always has a way out. An `aria-label` is necessary, because no
title is there.

The size is `full` or `large`, with a fixed height. On a phone, the dialog takes the complete window, and stays away from
the camera and from the line at the bottom.

### Keep a large content

With `keepMounted`, the content stays in the page after the first opening, so a window with many parts opens at once the
next time. The words in its fields, its state and the place of each part that scrolls stay too. While the dialog is closed,
its content is hidden, its effects are off, and React does not draw it. The dialog does not ask about text that is not
saved, because nothing is lost.

This needs React 19.2. With an older version, the content is new at each opening.

## Search for something

Give a [Search input](../forms/text-input.md) as `search`. It is the first line of the dialog and gets the focus. The
field always has the same place near the top, and the dialog is as high as what it found. With more rows, they scroll.
`Escape` and a press outside close the dialog, and a touch screen also shows a button for this. An `aria-label` is
necessary here too.

[All documents, with a search and actions](../../../examples/dialog/documents.tsx)

Use it for rows with small actions, or for several kinds of things in one list. If a row has only one action, use a
[Search dialog](search-dialog.md). Its rows are choices, and a screen reader cannot reach a button in a choice.

### Add your own keys

The keys of the field come from `onKeyDown` of the `SearchInput`. `results` is the box around the rows, which scrolls.
It takes a `ref`, `onKeyDown`, `onClick` and the other attributes of a `div`. `hints` tells the user the keys, in a quiet
line at the bottom.

[A search over projects, documents and settings](../../../examples/dialog/search.tsx)

## Close it

`DialogClose` is a [Button](../actions/button.md) that closes the dialog. `Escape`, the button at the top
and a press outside close it too. The focus goes back to the button that opened it. A dialog without `open` needs a `trigger`, or
`defaultOpen` to open one time.

While it is open, the page behind it gets no key, no press and no focus, and a screen reader does not find it. The search
of the browser and "Select all" still find its text.

To refuse the closing, to wait for its end, or to move the focus, see [Open and close](open-and-close.md).

A press outside never closes it while it has text that is not saved, see [Keep the text of the user](open-and-close.md#keep-the-text-of-the-user).

## Properties

The other attributes go to the window.

[DialogProps](../../../../packages/ui/src/components/dialog.tsx#DialogProps)
