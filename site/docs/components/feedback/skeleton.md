---
title: Skeleton
description: Lines in the place of a text that loads.
order: 606
---

[A summary that loads](../../../examples/skeleton/basic.tsx)

Use it to keep the place of the content, so that the page does not move. A screen reader does not read it.
Say in a text that the page loads if the wait is long.

## Keep the place of a list or of a card

`size="row"` has the height of a [Row](../data/row.md). `size="block"` fills its place, for example for a picture. Give this
place a height. For [Rows](../data/rows.md) with a tile and two lines, set `tile` too: it has their space at the edges.

[A card that loads](../../../examples/skeleton/block.tsx)

## Properties

The skeleton also accepts the attributes of a `div`.

[SkeletonProps](../../../../packages/ui/src/components/skeleton.tsx#SkeletonProps)
