---
title: Fold
description: Content that a control of your application opens and closes.
order: 412
---

[Costs that a button shows](../../../examples/fold/basic.tsx)

For a line with an arrow that opens a part, use a [Disclosure](disclosure.md). It works without a script.

The height changes in one step, and only the opacity moves. After the closing, the content leaves the page. With
`keepContent`, it stays there, so that a text that the user wrote is not lost.

`onClosed` runs after the end of the closing.

## Properties

[FoldProps](../../../../packages/ui/src/components/fold.tsx#FoldProps)
