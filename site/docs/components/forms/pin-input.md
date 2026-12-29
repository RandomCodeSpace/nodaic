---
title: Pin input
description: Takes a short code, one box for each character.
order: 203
---

[A sign-in code](../../../examples/pin-input/basic.tsx)

Use it for a one-time code of a known length. For a password, use a
[Text input](text-input.md). For an amount, use a [Number input](number-input.md).

## Act when the code is complete

Use `onComplete` to check the code as soon as the user gives the last character.

[A code that is checked](../../../examples/pin-input/complete.tsx)

## Accept letters

Set `characters="any"` for a code that also has letters.

[A code with letters](../../../examples/pin-input/letters.tsx)

## Label the input

Put it in a [Field](field.md) and say in the hint where the code is. It is one input, so paste and the code
from a message work.

## Properties

The input also accepts the attributes of an `input`.

[PinInputProps](../../../../packages/ui/src/components/pin-input.tsx#PinInputProps)
