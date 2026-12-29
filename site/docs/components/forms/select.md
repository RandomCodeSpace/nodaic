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

## Group the choices

Put `'line'` between two groups of choices.

[Choices in two groups](../../../examples/select/lines.tsx)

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
