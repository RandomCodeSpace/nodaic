---
title: Radio group
description: One choice from a few that are all visible, one below the other or in columns.
order: 207
---

[How to merge a branch](../../../examples/radio-group/basic.tsx)

Use a radio group for two to about seven choices with short labels. For short words in one line, use
[Segmented](segmented.md). If a press must answer at once, use
[Answer buttons](answer-buttons.md). For choices with an explanation, use [Choice cards](choice-cards.md). For a
long list, use a [Select](select.md).

## Read the choice

Set `value` and `onValueChange`.

[A plan and its price](../../../examples/radio-group/controlled.tsx)

## Use columns

[Three short names](../../../examples/radio-group/columns.tsx)

With `columns`, short options stand beside each other. A cell is 168 px wide or wider, and wider still if a name
has 20 letters or more. So a narrow place has one column. Left and right go to the next option, and up and down go to the one in the same column. If all
options are in one row, up and down go to the one before and after too. At the ends, the keys go around, as in a group of the
browser.

A `label` can be an element, for example a name with the mark `Recommended`. The group cannot count its letters, so say with
`letters` how many the longest one has. Count a mark with its words too.

[A name with a mark](../../../examples/radio-group/letters.tsx)

## Show an error

Put the group in a [Field](field.md) to add a hint or an error.

[A choice that is necessary](../../../examples/radio-group/error.tsx)

## Name the group

Set `label`. If the name must not be visible, set `aria-label`. The arrow keys move between the choices.

## Properties

The group also accepts the attributes of a `div`.

[RadioGroupProps](../../../../packages/ui/src/components/radio-group.tsx#RadioGroupProps)

[ChoiceOption](../../../../packages/ui/src/components/radio-group.tsx#ChoiceOption)
