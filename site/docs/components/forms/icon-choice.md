---
title: Icon choice
description: One icon, emoji or short text from a few given ones.
order: 212
---

[The icon of a list](../../../examples/icon-choice/basic.tsx)

Use it if the user takes an icon for a thing, for example for a folder. It is the partner of a [Color choice](color-choice.md): the
marks, the ring and the distances are the same. For a choice that needs words, use [Choice cards](choice-cards.md).

## Give the icons

Each option has an `icon` or a `text`, and not both. `icon` is a drawing from any library: it gets 20 px and the color of the text.
`text` is one emoji, or one or two letters.

Give each icon a name as `label`. A screen reader reads it, and it shows at the pointer.

If a thing can have no icon, add an option with the value `''` and only a `label`. It has a mark of its own.

## Show it in the chosen color

Set `series` to the color of data that the user took. Then the chosen icon stands on this color.

[A folder with a color and an icon](../../../examples/icon-choice/dialog.tsx)

## Know the grid

Ten icons stand in one line, and five in a narrow place, so a group of ten or twenty is always complete. Nothing scrolls to the
side. Offer about twenty icons. More than that takes a person longer than it helps.

## Use it in a form

The icons are radio buttons. Set `name`, and the form gets the `value` of the chosen one. The arrow keys change the choice. For a
hint or an error, put it in a [Field](field.md) and give the name there.

## Properties

[IconChoiceProps](../../../../packages/ui/src/components/icon-choice.tsx#IconChoiceProps)

[IconChoiceOption](../../../../packages/ui/src/components/icon-choice.tsx#IconChoiceOption)
