---
title: Prose
description: Gives plain HTML, for example from Markdown, the styles of a long text.
order: 405
---

[Release notes](../../../examples/prose/basic.tsx)

Use it around HTML that you do not write element by element. For one paragraph of your own, use
[Text](text.md).

## Show a table in the text

A plain table also gets styles. For data that the application owns, use a [Table](../data/table.md).

[A text with a table](../../../examples/prose/table.tsx)

## Mix in components

A component inside the text keeps its own style.

[A note in a text](../../../examples/prose/component.tsx)

## Keep correct HTML

`Prose` only styles the elements. Give each image an `alt` text and keep the levels of the headings.

## Properties

`Prose` has no properties of its own. It accepts the attributes of a `div`.
