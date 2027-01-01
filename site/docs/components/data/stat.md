---
title: Stat
description: One important number with its name.
order: 505
---

[Numbers of a month](../../../examples/stat/basic.tsx)

Use it for a few numbers that the user looks for first. For many numbers, use a [Table](table.md). For an
amount of a limit, use a [Meter](../feedback/progress.md).

## Show a change

Set `change` and `direction`. Set `tone` to say if the change is good or bad, because up is not always
good. Both need a `change`.

[A change that is good and one that is bad](../../../examples/stat/change.tsx)

## Say the direction in your language

Set `directionLabel`. A screen reader says it in place of the arrow.

[A change in German](../../../examples/stat/label.tsx)

## Write the unit

Put the unit in the value or in the label, so that the number has a meaning alone.

## Properties

The stat also accepts the attributes of a `dl`.

[StatProps](../../../../packages/ui/src/components/stat-number.tsx#StatProps)
