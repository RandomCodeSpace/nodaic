---
title: Grid
description: Columns of the same width that need no breakpoints.
order: 302
---

[Numbers of a week](../../../examples/grid/basic.tsx)

Use a grid for parts of the same kind, for example cards or numbers. For a row or a column, use a
[Stack](stack.md).

## Set the width of a column

`min` is the smallest width of a column. The grid makes as many columns as fit.

[Wide columns](../../../examples/grid/wide.tsx)

## Change the space

Set `gap` for the space between the parts, and `padding` for the space around them.

[Fields with little space](../../../examples/grid/gap.tsx)

## Keep the reading order

A screen reader reads the parts from the first row to the last, in the order of the code.

## Properties

The grid also accepts the attributes of a `div`.

[GridProps](../../../../packages/ui/src/components/grid.tsx#GridProps)
