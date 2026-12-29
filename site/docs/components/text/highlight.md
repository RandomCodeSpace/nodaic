---
title: Highlight
description: Marks the words of a search in a text.
order: 406
---

[A search result](../../../examples/highlight/basic.tsx)

Use it in the results of a search, so that the user sees why a result is there. To mark lines of code, use
a [Code block](code-block.md). For a search in a long text, see [Prose](prose.md).

## Follow the search

Give the value of the search input as `query`. Each word of it gets a mark.

[Marks that follow the typing](../../../examples/highlight/live.tsx)

## Do not use it for meaning

A screen reader does not say the mark. If a word is important, say so in the text.

## Properties

The component also accepts the attributes of a `span`. Its child is a string.

[HighlightProps](../../../../packages/ui/src/components/highlight.tsx#HighlightProps)
