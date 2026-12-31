---
title: Separator
description: A line between two parts.
order: 305
---

[A line between two parts](../../../examples/separator/basic.tsx)

Use it when space alone does not show where a part ends. For parts with titles, use a
[Group](group.md).

## Put a word on the line

Give the separator a short text.

[Two ways to sign in](../../../examples/separator/text.tsx)

With `align="start"`, the text stands at the start of the line. A line without a text and a vertical line do not have it. A `tone` gives both a meaning, for example `danger` above a part that
goes away. Say it in the text too, because a color alone says nothing to a screen reader.

## Separate parts of a row

Set `orientation="vertical"`.

[A line between two numbers](../../../examples/separator/vertical.tsx)

## Know what a screen reader gets

A line without text is a separator for a screen reader. A line with text is only the text.

## Properties

The separator also accepts the attributes of an `hr`.

[SeparatorProps](../../../../packages/ui/src/components/separator.tsx#SeparatorProps)
