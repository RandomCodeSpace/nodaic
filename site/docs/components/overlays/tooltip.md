---
title: Tooltip
description: A few words about a control, on hover or focus.
order: 756
---

[Tools of a graph](../../../examples/tooltip/basic.tsx)

A touch screen does not show a tooltip. The control must be clear without it.

A control with a tooltip costs almost nothing until the tooltip opens, so a long list can have one for each button.

## Explain something

For sentences that explain a name, use an [Info tip](info-tip.md).

For another mark whose only task is to explain, set `openOnPress`. Then it also opens with a finger.

[A question mark](../../../examples/tooltip/press.tsx)

## Show a cut name

With `onlyIfCut`, the tooltip opens only while the text of its control is cut. Give it the complete text.

## Change the delay

A tooltip opens after 0.6 seconds, and the next one opens at once. `TooltipProvider` changes the delay for all
tooltips in it.

## Say why a button is off

A `Button` with `disabled` and a tooltip stays reachable with the keyboard.

[A button that is off](../../../examples/tooltip/disabled.tsx)

## Properties

[TooltipProps](../../../../packages/ui/src/components/tooltip.tsx#TooltipProps)

[TooltipProviderProps](../../../../packages/ui/src/components/tooltip.tsx#TooltipProviderProps)
