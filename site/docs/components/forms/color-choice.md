---
title: Color choice
description: One color from a few given ones.
order: 212
---

[The color of a project](../../../examples/color-choice/basic.tsx)

Use it if the user takes one of a few colors that you give. For any color, use a [Color input](color-input.md). To let the user take an
icon too, put an [Icon choice](icon-choice.md) below it.

## Give the colors

Each option has a `series` or a `color`. `series` is one of the 8 colors of data of the look, as a
[Tile](../data/tile.md) and a chart have them. It is right in each look and in a dark scheme. `color` is a value of your own, for
example `#1b51a5`, and it is always the same. If it is nearly as light or as dark as the page, it gets a quiet edge.

Give each color a name as `label`. A screen reader reads it, and it shows at the pointer. Use the name that people say, for
example "Blue", and not the value.

## See the choice

The chosen color has a line around its cell. So a person who does not see the colors well can find it too. If the color has a meaning for
your application, show its name in the page.

## Use it in a form

The colors are radio buttons. Set `name`, and the form gets the `value` of the chosen one. The arrow keys change the choice.

## Properties

[ColorChoiceProps](../../../../packages/ui/src/components/color-choice.tsx#ColorChoiceProps)

[ColorChoiceOption](../../../../packages/ui/src/components/color-choice.tsx#ColorChoiceOption)
