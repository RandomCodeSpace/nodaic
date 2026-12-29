---
title: Tour
description: Shows parts of a page one after the other, with a short text for each.
order: 704
---

[A tour of two fields](../../../examples/tour/basic.tsx)

Use it to show a new user where the important parts are. The user starts it with a button. For help with one
part, use a hint beside the part.

## Point to a part

Each step has a `target`: a function that returns the element. A React ref is the usual way.

[A tour with three steps](../../../examples/tour/steps.tsx)

## Know when it ends

`onOpenChange` gives `false` when the user finishes or closes the tour. The reason `done` says that the user saw all
steps. See [Open and close](../overlays/open-and-close.md).

[A tour that says it is done](../../../examples/tour/done.tsx)

## Keep the steps short

The focus goes into the step, and a screen reader says the title and the text. Say in the text which part
you show, because a screen reader user cannot see the pointer.

## Properties

The button also accepts the attributes of a `button`.

[TourProps](../../../../packages/ui/src/components/tour.tsx#TourProps)

[TourStep](../../../../packages/ui/src/components/tour.tsx#TourStep)
