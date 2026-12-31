---
title: Pane
description: A column beside the content that is always there, with the ground of a sidebar.
order: 314
---

[Tasks beside the content](../../../examples/pane/basic.tsx)

Use it for facts about the page that stay in view, for example its tasks and its files. It has no head, no button and no width
of its own: your layout gives its place and its width. If its content is too long, it scrolls alone. It has no space inside, so
put your content in an element with a `padding`.

For a column that a person opens, closes or makes larger, use the `panel` of a [Workspace](workspace.md). To hide the column
while that panel is open, set `hidden`.

`side="start"` puts the line at its other side, for a column before the content.

## Properties

`Pane` also accepts the attributes of an `aside`.

[PaneProps](../../../../packages/ui/src/components/pane.tsx#PaneProps)
