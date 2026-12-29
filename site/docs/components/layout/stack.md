---
title: Stack
description: Puts parts in a column or a row with the same space between them.
order: 301
---

[A short form in a column](../../../examples/stack/basic.tsx)

Use a stack instead of margins of your own. For columns of the same width, use a [Grid](grid.md). For a row
of buttons, use [Actions](group.md).

## Put parts in a row

Set `direction="row"`. Set `justify="between"` to push the first and the last part apart.

[A title and its button](../../../examples/stack/row.tsx)

## Set the space

`gap` is the space between the parts, and `padding` is the space around them. Both have the same steps, from
`none` to `xl`.

## Let a row break

Set `wrap`, so that a narrow screen has no parts outside of it.

[A row of tags](../../../examples/stack/wrap.tsx)

## Keep the reading order

A screen reader reads the parts in the order of the code. Put them in the order that you want them read.

## Properties

The stack also accepts the attributes of a `div`.

[StackProps](../../../../packages/ui/src/components/stack.tsx#StackProps)
