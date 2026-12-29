---
title: Steps
description: The steps of a task, with the step that is current.
order: 702
---

[A release in four steps](../../../examples/steps/basic.tsx)

Use it for a task with a fixed order. For events with a time, use a [Timeline](../data/timeline.md).

## Put the steps in a column

Set `direction="column"`.

[A column of steps](../../../examples/steps/column.tsx)

## Show a failure

Set the state of a step to `failed`.

[A step that failed](../../../examples/steps/failed.tsx)

## Name the list

Give it `aria-label`. A screen reader says the state after each label. You can
[translate the states](../../languages.md).

## Properties

The list also accepts the attributes of an `ol`.

[StepsProps](../../../../packages/ui/src/components/steps.tsx#StepsProps)

[Step](../../../../packages/ui/src/components/steps.tsx#Step)
