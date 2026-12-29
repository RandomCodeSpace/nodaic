---
title: Sources
description: The numbered sources of an answer, and marks in the text that point to them.
order: 908
---

[Two sources of an answer](../../examples/sources/basic.tsx)

Use it below an answer that comes from documents or pages. For one link in a sentence, use a
[Link](../components/text/link.md).

## Point to a source in the text

Put a `SourceMark` after the sentence. Give `Sources` an `id`. Then source 2 has the id `{id}-2`.

[A mark that goes to its source](../../examples/sources/marks.tsx)

## Leave out an address

Without `href`, a source is a text. An address that can run code, for example `javascript:`, gets no link,
so you can give an address from a model to the component.

[Sources without a link](../../examples/sources/plain.tsx)

## Name the list and the marks

The name of the list is "Sources", or the `title`. A screen reader says "Source 2" for a mark. Set `label`
to say the title of the source too.

## Properties

`Sources` also accepts the attributes of a `div`, and `SourceMark` those of an `a`.

[SourcesProps](../../../packages/chat/src/components/sources.tsx#SourcesProps)

[Source](../../../packages/chat/src/components/sources.tsx#Source)

[SourceMarkProps](../../../packages/chat/src/components/sources.tsx#SourceMarkProps)
