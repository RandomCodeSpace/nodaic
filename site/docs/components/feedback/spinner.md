---
title: Spinner
description: Shows that something runs, with no known end.
order: 605
---

[A list that loads](../../../examples/spinner/basic.tsx)

Give it a `label`, or put a text beside it that says the same. If you know how much is done, use
[Progress](progress.md). A [Button](../actions/button.md) has its own `busy` state.

## Move one mark, and not all

Use a spinner for the one thing that a person waits for: the answer that arrives now, or a place that loads for a short time.
In a list, a count or a step, use a [Dot](../data/dot.md) with `tone="work"`. It is the same point, and it stands still. So the
cost of a page does not grow with the work in it.

The parts of a conversation do this for you: only the line of the last turn that runs has a spinner.

## What it costs

A spinner is one point that blinks. It has no CSS animation: one timer changes all spinners of a page together, two times a
second, and only while a person can see them. So a slow or remote screen gets two small pictures a second, and not 60. It stands still if the system or
your application wants no movement: see [Looks](../../looks.md#stop-the-spinner).

## Show it only for a long wait

With `late`, the spinner shows after 0.3 seconds, so a short wait has no flash. It keeps its place, and a screen reader
has its `label` from the start. A [Skeleton](skeleton.md) has the same property.

[A fast and a slow list](../../../examples/spinner/late.tsx)

## Properties

The spinner also accepts the attributes of a `span`.

[SpinnerProps](../../../../packages/ui/src/components/spinner.tsx#SpinnerProps)
