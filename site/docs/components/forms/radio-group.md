---
title: Radio group
description: One choice from a few that are all visible, one below the other.
order: 207
---

[How to merge a branch](../../../examples/radio-group/basic.tsx)

Use a radio group for two to about seven choices with short labels. For short words in one line, use
[Segmented](segmented.md). For choices with an explanation, use [Choice cards](choice-cards.md). For a
long list, use a [Select](select.md).

## Read the choice

Set `value` and `onValueChange`.

[A plan and its price](../../../examples/radio-group/controlled.tsx)

## Show an error

Put the group in a [Field](field.md) to add a hint or an error.

[A choice that is necessary](../../../examples/radio-group/error.tsx)

## Name the group

Set `label`. If the name must not be visible, set `aria-label`. The arrow keys move between the choices.

## Properties

The group also accepts the attributes of a `div`.

[RadioGroupProps](../../../../packages/ui/src/components/radio-group.tsx#RadioGroupProps)

[ChoiceOption](../../../../packages/ui/src/components/radio-group.tsx#ChoiceOption)
