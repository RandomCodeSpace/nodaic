---
title: Button
description: Starts an action. Its label says what happens after the press.
order: 100
---

[Four kinds of buttons](../../../examples/button/variants.tsx)

Use one `primary` button for the main action of a view. `danger` is for the button that causes a loss, not
for the button that opens the question about it.

## Show that an action runs

Set `busy` while you wait. The button keeps its focus and its width, and ignores more presses. A ring covers the
text, and a screen reader still says it.

[A button that is busy](../../../examples/button/busy.tsx)

## Use an icon

An icon before the label helps to find an action again. If there is no room for a label, use `IconButton`.
Its `label` is necessary: a screen reader says it, and it appears below the pointer.

[Buttons with an icon](../../../examples/button/icons.tsx)

## Put a button in a row

`tiny` is for the rows of a list or a table, and `small` is for a bar with many tools. They show 24 and 28 pixels, but they
react to a press in 32 pixels, or in 44 pixels with a finger. Only a `medium` button grows on a touch screen.

[Small tools for a file](../../../examples/button/tiny.tsx)

## Put a button in a sentence

`link` looks as a link and takes the letters of the text around it. If the press opens a page, use a
[Link](../text/link.md).

[A button after a text](../../../examples/button/link.tsx)

Outside of a sentence, `quiet` takes the line away until the pointer or the focus is on it. `ButtonLink` has the same with
`variant="link"`. With a `tone`, the words have its color.

## Say why a button is off

An `IconButton` with `disabled` can have a `reason`. It then stays reachable, its title shows the reason below the pointer, and a
screen reader says it. The title comes only with a pointer. For the keyboard too, put a [Tooltip](../overlays/tooltip.md) around
the button.

A button with `disabled` gets no focus. If it must say why it is off, put a [Tooltip](../overlays/tooltip.md) around it: then it
stays reachable. With `aria-disabled` it looks off, but your `onClick` runs, for example to show what is missing.

## Give a button a tone

A `quiet` button can have a `tone`. With `neutral`, it is grey until the pointer or the focus is on it. Use this for a page
with many small buttons. With a different tone, only its text has the color.

A `quiet` button has space around its words, but no ground. With `flush`, its words start at the edge of the text around it.
Use `flush="end"` for the last button in the head of a page. It also works with `IconButton`.

A `primary` button with `tone="danger"` is red. Use it only for the last step before a loss.

[Grey, colored and red buttons](../../../examples/button/tone.tsx)

## Open a page

For a press that goes to a different page, use `ButtonLink`. It is a link, so the user can open it in a new
tab.

`IconLink` is a link that looks as an icon button.

In a line of small `quiet` buttons that open pages, set `aria-current="page"` on the one of the present page. It has the ground of
the chosen row in a list, and a screen reader says it.

## Put a button over content

A button that lies over content that scrolls needs a solid surface. Set `raised`.

## Properties

All of them also accept the attributes of their element. The type of a button is `button`. Use
`type="submit"` for the button that sends a form.

[ButtonProps](../../../../packages/ui/src/components/button.tsx#ButtonProps)

[IconButtonProps](../../../../packages/ui/src/components/button.tsx#IconButtonProps)

[ButtonLinkProps](../../../../packages/ui/src/components/button.tsx#ButtonLinkProps)

[IconLinkProps](../../../../packages/ui/src/components/button.tsx#IconLinkProps)
