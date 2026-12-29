---
title: Segmented
description: One choice from two to five short words that are all visible.
order: 208
---

[The view of a project](../../../examples/segmented/basic.tsx)

Use it to change the view or the unit. For longer labels, use a [Radio group](radio-group.md). For an
on or off setting, use a [Switch](switch.md). For links to other pages, use
[NavTabs](../navigation/nav.md).

## Fill the line

Set `wide` to give all parts the same width.

[A wide control](../../../examples/segmented/wide.tsx)

## Show the result

Set `value` and `onValueChange`, and change the content below.

[A list of files or of commits](../../../examples/segmented/controlled.tsx)

## Name the control

Set `label` or `aria-label`. An option that is only an icon needs a text for a screen reader, for example
in [VisuallyHidden](../text/visually-hidden.md). The arrow keys move between the parts.

## Properties

The control also accepts the attributes of a `div`.

[SegmentedProps](../../../../packages/ui/src/components/segmented.tsx#SegmentedProps)
