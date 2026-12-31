---
title: Spinner
description: Shows that something runs, with no known end.
order: 605
---

[A list that loads](../../../examples/spinner/basic.tsx)

Give it a `label`, or put a text beside it that says the same. If you know how much is done, use
[Progress](progress.md). A [Button](../actions/button.md) has its own `busy` state.

It is the one mark for work that runs, in each component and in each place. Only its size and its color can differ. All
other states have a mark that stands still, for example a [Dot](../data/dot.md).

## What it costs

A spinner has no animation. One timer moves all spinners of a page together, three times a second, and only while a person
can see them. So a slow or remote screen gets three small pictures a second, and not 60. It stands still if the system or
your application wants no movement: see [Looks](../../looks.md#stop-the-spinner).

## Show it only for a long wait

With `late`, the spinner shows after 0.3 seconds, so a short wait has no flash. It keeps its place, and a screen reader
has its `label` from the start. A [Skeleton](skeleton.md) has the same property.

[A fast and a slow list](../../../examples/spinner/late.tsx)

## Properties

The spinner also accepts the attributes of a `span`.

[SpinnerProps](../../../../packages/ui/src/components/spinner.tsx#SpinnerProps)
