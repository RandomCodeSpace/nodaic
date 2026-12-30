---
title: Copy button
description: Copies a text to the clipboard.
order: 104
---

[An install command](../../../examples/copy-button/basic.tsx)

It shows a check mark for a short time, and a screen reader says the result. A
[Code block](../text/code-block.md) has its own copy button.

## Copy a text from a server

Give `text` a function that makes the text at the press. It can also give a promise. The button shows that it waits, and it
says "Copied" only when the text is in the clipboard. If the text does not come, or if the browser refuses, it says "Copy failed".

[A report that comes at the press](../../../examples/copy-button/server.tsx)

Safari permits a copy only in the press itself. So start the work in the function, and not before the press. On a page
without `https`, some browsers refuse a text that comes late.

## Properties

It also accepts the properties of an `IconButton`, without `label` and the children.

[CopyButtonProps](../../../../packages/ui/src/components/copy-button.tsx#CopyButtonProps)
