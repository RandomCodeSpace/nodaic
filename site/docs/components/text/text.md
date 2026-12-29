---
title: Text
description: A paragraph or a short text with a size, a tone and a weight.
order: 401
---

[Two lines of a run](../../../examples/text/basic.tsx)

Use it for text that needs a size, a tone or a limit. For a long text from Markdown or an editor, use
[Prose](prose.md). For a title, use a [Heading](heading.md).

## Show a state

Set `tone`. Say the state in words too, because color alone is not sufficient.

[Texts with a tone](../../../examples/text/tones.tsx)

For a text that is only less important, use `tone="neutral"`. It is the quiet text of all components.

## Name something with a caption

`caption` is a small, quiet name: for a fact, or for the words after it. For a title of a part of the page, use a
[Heading](heading.md) with `size="caption"`.

[A title and a word as captions](../../../examples/text/caption.tsx)

## Cut a long text

Set `lines` to show only the first lines.

[A text of two lines](../../../examples/text/lines.tsx)

## Align numbers

Set `numeric`, so that all digits have the same width.

[Amounts in a column](../../../examples/text/numeric.tsx)

## Keep the full text available

A screen reader reads the full text of a cut paragraph. A person who looks at the screen does not see it,
so give a way to open it.

## Properties

The text also accepts the attributes of a `p`.

[TextProps](../../../../packages/ui/src/components/text.tsx#TextProps)
