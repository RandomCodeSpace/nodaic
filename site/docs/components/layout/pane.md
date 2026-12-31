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

## Open a page in the column

[A page with its tasks](../../../examples/pane/page.tsx)

A `PanePage` takes the place of the content, for example for one long list. Its head stays at the top, with a button that goes
back, the title, and your `tools`. The content scrolls below it, and a list such as [Rows](../data/rows.md) fills it. So a
person needs no window, and what is beside the column does not move. It works in the `panel` of a
[Workspace](workspace.md) too, with `header: false`.

When the page opens, the focus goes to the button "Back". When it closes, the focus goes back to the control that opened it. If
the page takes the place of this control, give its ref as the `opener`.

The column needs a height, or the page is as high as its content.

## Properties

`Pane` also accepts the attributes of an `aside`.

[PaneProps](../../../../packages/ui/src/components/pane.tsx#PaneProps)

`PanePage` accepts the attributes of a `section`.

[PanePageProps](../../../../packages/ui/src/components/pane-page.tsx#PanePageProps)
