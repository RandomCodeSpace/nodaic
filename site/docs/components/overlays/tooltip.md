---
title: Tooltip
description: A few words about a control, on hover or focus.
order: 756
---

[Tools of a graph](../../../examples/tooltip/basic.tsx)

A touch screen does not show a tooltip. The control must be clear without it.

## Share the delay

Put one `TooltipProvider` around the application. After the first tooltip, the next one opens at once.

## Say why a button is off

A `Button` with `disabled` and a tooltip stays reachable with the keyboard.

[A button that is off](../../../examples/tooltip/disabled.tsx)

## Properties

[TooltipProps](../../../../packages/ui/src/components/tooltip.tsx#TooltipProps)

[TooltipProviderProps](../../../../packages/ui/src/components/tooltip.tsx#TooltipProviderProps)
