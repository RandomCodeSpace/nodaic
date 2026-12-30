---
title: Spinner
description: Shows that something runs, with no known end.
order: 605
---

[A list that loads](../../../examples/spinner/basic.tsx)

Give it a `label`, or put a text beside it that says the same. If you know how much is done, use
[Progress](progress.md). A [Button](../actions/button.md) has its own `busy` state.

## Use a quiet mark

In a list or in a line of text, use `kind="dots"`. Three small points light one after the other. Only their opacity
changes, so they cost little on a slow or remote screen.

[Points in a line of text](../../../examples/spinner/dots.tsx)

## Show it only for a long wait

With `late`, the spinner shows after 0.3 seconds, so a short wait has no flash. It keeps its place, and a screen reader
has its `label` from the start. A [Skeleton](skeleton.md) has the same property.

[A fast and a slow list](../../../examples/spinner/late.tsx)

## Properties

The spinner also accepts the attributes of a `span`.

[SpinnerProps](../../../../packages/ui/src/components/spinner.tsx#SpinnerProps)
