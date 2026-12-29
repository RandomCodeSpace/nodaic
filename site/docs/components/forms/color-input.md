---
title: Color input
description: Takes a color as a hex value, from the keyboard, the picker or a swatch.
order: 212
---

[The color of a label](../../../examples/color-input/basic.tsx)

Use it when the user selects any color. For a few fixed colors with a meaning, use a
[Radio group](radio-group.md) with names.

## Offer fixed colors

Set `options` to show swatches. Each swatch needs a name.

[A color with swatches](../../../examples/color-input/swatches.tsx)

## Read the value

The value is six hex digits with `#`, or an empty text.

[A preview of the color](../../../examples/color-input/controlled.tsx)

## Name the input

Put it in a [Field](field.md). Give each option a `label`, because a person who cannot see the color needs
the name.

## Properties

The input also accepts the attributes of an `input`.

[ColorInputProps](../../../../packages/ui/src/components/color-input.tsx#ColorInputProps)

[ColorOption](../../../../packages/ui/src/components/color-input.tsx#ColorOption)
