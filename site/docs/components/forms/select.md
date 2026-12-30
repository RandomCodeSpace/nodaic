---
title: Select
description: One choice from a short list that opens.
order: 204
---

[The region of a project](../../../examples/select/basic.tsx)

Use a select for one choice from about five to twenty. It is the `select` of the browser, so a phone shows
its own picker. For two to five choices that must be visible, use [Segmented](segmented.md) or a
[Radio group](radio-group.md). For a choice that needs an explanation, use
[Choice cards](choice-cards.md).

## Make it as wide as its words

A select is as wide as its longest option, from 10 to 20 rem. In a [Field](field.md), it is as wide as the other fields, and on a
phone it has the complete width. To fill a different place, set `wide`.

[A setting in a row](../../../examples/select/row.tsx)

## Group the choices

Put `'line'` between two groups of choices.

[Choices in two groups](../../../examples/select/lines.tsx)

## Add a second line

`detail` is a second line in the open list, for example a price. The closed select shows only the label. A browser that draws
the list of the system, for example Firefox or a phone, shows the detail behind the label.

An option with `hidden` is not in the list. If it is the value, the closed select shows its label, for example "Select a
plan".

## Open it from outside

Call `showPicker()` on the ref, after a press of the user.

## Read the choice

Set `value` and `onValueChange`. The type of the value is the type of your options.

[A view that follows the choice](../../../examples/select/controlled.tsx)

## Know the limits

The browser opens and closes the list, and tells nobody. If your code must know it or refuse it, use a
[Combobox](combobox.md), or a [Menu](../overlays/menu.md) with a `MenuRadioGroup`.

## Label the select

Put it in a [Field](field.md), or give it `aria-label`.

## Properties

The select also accepts the attributes of a `select`, except `multiple` and `size`.

[SelectProps](../../../../packages/ui/src/components/select.tsx#SelectProps)
