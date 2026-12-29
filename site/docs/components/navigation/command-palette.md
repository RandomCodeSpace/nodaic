---
title: Command palette
description: A search for commands that opens over the page.
order: 703
---

[Commands of a project](../../../examples/command-palette/basic.tsx)

Use it as a fast way to commands that also have their own place on the screen. For a short list of commands,
use a [Toolbar](../actions/toolbar.md).

## Group the commands

Set `group` on a command. The last five commands that the user ran are in "Recent".

[Commands in groups](../../../examples/command-palette/groups.tsx)

## Load the commands

Give `options` a promise. Keep the same promise between renders.

[Commands from a server](../../../examples/command-palette/load.tsx)

## Choose the keys

Control or Command and `K` open the palette. Set `shortcut` to a different key, or to `false`. Use one
palette with a shortcut on a page. The button also opens it, so a user without a keyboard can use it.

## Close it

To refuse the closing, to wait for its end, or to move the focus, see [Open and close](../overlays/open-and-close.md).

## Properties

The button also accepts the attributes of a `button`.

[CommandPaletteProps](../../../../packages/ui/src/components/command-palette.tsx#CommandPaletteProps)

[Command](../../../../packages/ui/src/components/command-palette.tsx#Command)
