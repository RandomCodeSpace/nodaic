---
title: Rating
description: An opinion as a number of stars.
order: 211
---

[Rate a run of support](../../../examples/rating/basic.tsx)

Use it for an opinion about a thing. For an exact number, use a [Number input](number-input.md). For an
amount of a whole, use a [Meter](../feedback/progress.md).

## Show an average

Set `value` and `readOnly`. The value can then be a part of a star.

[An average of 4.3](../../../examples/rating/read-only.tsx)

## Name the stars in your language

Set `starLabel` to change the name of each star.

[German names for the stars](../../../examples/rating/labels.tsx)

## Name the rating

Put it in a [Field](field.md), or give it `aria-label`. The arrow keys move between the stars.

## Properties

The rating also accepts the attributes of a `div`.

[RatingProps](../../../../packages/ui/src/components/rating.tsx#RatingProps)
