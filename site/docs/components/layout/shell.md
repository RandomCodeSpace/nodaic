---
title: Shell
description: The frame of an application, with a bar, a navigation and a panel for details.
order: 300
---

[A small application](../../../examples/shell/basic.tsx)

Use one shell for a complete application. It fills the window, and each part scrolls by itself. For a part
of a page, use a [Grid](grid.md) or a [Splitter](splitter.md). If the user must change the widths, or open and close the
panel, use a [Workspace](workspace.md).

## Show details beside the content

Set `panel`. On a narrow screen, the panel is below the content.

[A shell with a panel](../../../examples/shell/panel.tsx)

## Use your own bar

`Bar` has the button that opens the navigation on a narrow screen. In your own bar, put a `RailButton`.
`Spacer` pushes the items after it to the end of the line.

[A bar with your own button](../../../examples/shell/bar.tsx)

Put a [Skip link](../navigation/skip-link.md) before the shell.

## Name the parts

Set `railLabel` and `panelLabel` if "Navigation" and "Details" are not correct, or if the page is not in
English. The content is the `main` element, so use one shell on a page.

## Properties

`Shell` also accepts the attributes of a `div`, and `Bar` those of a `header`. `RailButton` accepts the
properties of an [IconButton](../actions/button.md). `Spacer` has no properties.

[ShellProps](../../../../packages/ui/src/components/shell.tsx#ShellProps)

[BarProps](../../../../packages/ui/src/components/shell.tsx#BarProps)

[RailButtonProps](../../../../packages/ui/src/components/shell.tsx#RailButtonProps)
