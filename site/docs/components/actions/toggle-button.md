---
title: Toggle button
description: A button that stays pressed until the next press.
order: 102
---

[A button that pins a project](../../../examples/toggle-button/basic.tsx)

Use a toggle button for a mode of a view, for example "Pin" or "Bold". For a setting of the
application, use a [Switch](../forms/switch.md). For one choice from a few, use
[Segmented](../forms/segmented.md).

## Keep the state

Set `pressed` and `onPressedChange` to keep the state in your application.

[A filter that the application reads](../../../examples/toggle-button/controlled.tsx)

## Keep the name

Do not change the label when the state changes. A screen reader says the name and "pressed", so a label
such as "Unpin" says the state two times, and wrong. An icon without a text needs `aria-label`.

## Properties

The button also accepts the properties of a [Button](button.md), except `variant="primary"` and `type`.

[ToggleButtonProps](../../../../packages/ui/src/components/toggle-button.tsx#ToggleButtonProps)
