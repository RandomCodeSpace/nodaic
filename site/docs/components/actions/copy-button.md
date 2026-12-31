---
title: Copy button
description: Copies a text to the clipboard.
order: 104
---

[An install command](../../../examples/copy-button/basic.tsx)

It shows a green check mark and the word "Copied" for 1.5 seconds, and a screen reader says it one time. The word stands over what
is beside the button, so nothing moves. It stands at the side with room. A
[Code block](../text/code-block.md) has its own copy button.

## Show words

With `showLabel`, the `label` stands beside the icon, for example in a row of other buttons. After a press, it says
"Copied". The width stays.

[Two copies](../../../examples/copy-button/words.tsx)

## Copy a text from a server

Give `text` a function that makes the text at the press. It can also give a promise. The button shows that it waits, and it
says "Copied" only when the text is in the clipboard. If the text does not come, or if the browser refuses, it says "Copy failed".

[A report that comes at the press](../../../examples/copy-button/server.tsx)

Safari permits a copy only in the press itself. So start the work in the function, and not before the press. On a page
without `https`, some browsers refuse a text that comes late.

## Properties

It also accepts the properties of an `IconButton`, or of a `Button` with `showLabel`, without the children.

[CopyButtonProps](../../../../packages/ui/src/components/copy-button.tsx#CopyButtonProps)
