---
title: Button
description: Starts an action. Its label says what happens after the press.
order: 100
---

[Four kinds of buttons](../../../examples/button/variants.tsx)

Use one `primary` button for the main action of a view. `danger` is for the button that causes a loss, not
for the button that opens the question about it.

## Show that an action runs

Set `busy` while you wait. The button keeps its focus and ignores more presses.

[A button that is busy](../../../examples/button/busy.tsx)

## Use an icon

An icon before the label helps to find an action again. If there is no room for a label, use `IconButton`.
Its `label` is necessary: a screen reader says it, and it appears below the pointer.

[Buttons with an icon](../../../examples/button/icons.tsx)

## Open a page

For a press that goes to a different page, use `ButtonLink`. It is a link, so the user can open it in a new
tab.

## Properties

All of them also accept the attributes of their element. The type of a button is `button`. Use
`type="submit"` for the button that sends a form.

[ButtonProps](../../../../packages/ui/src/components/button.tsx#ButtonProps)

[IconButtonProps](../../../../packages/ui/src/components/button.tsx#IconButtonProps)

[ButtonLinkProps](../../../../packages/ui/src/components/button.tsx#ButtonLinkProps)
