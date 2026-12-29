---
title: Tile
description: A square mark for a thing, with a picture, an icon or a letter.
order: 510
---

[Projects with their mark](../../../examples/tile/basic.tsx)

A tile is only decoration, so put it beside the name. For a person, use an [Avatar](avatar.md).

## Choose the content

Give it `src` for a picture, and an `icon` or a `text` that shows if the picture fails. `series` is a color of data.

`onImageError` tells that the picture failed. A new number in `attempt` loads it again.

## Properties

[TileProps](../../../../packages/ui/src/components/tile.tsx#TileProps)
