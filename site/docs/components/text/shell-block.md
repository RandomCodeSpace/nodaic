---
title: Shell block
description: Commands with their output in one block, as in a shell.
order: 404
---

[Three commands](../../../examples/shell-block/basic.tsx)

Use it for a run of commands that belong together. For one command without an output, or for lines of code, use a
[Code block](code-block.md). For a panel where a person works with commands, or for an output of thousands of lines, use a
[Command log](command-log.md).

Give the commands in `entries`, each with its `command` and its `output`. A command has no `$`: the block draws it, and a
person who copies the text does not get it. Long lines break, so nothing scrolls to the side.

## Copy a command

Each command has a button that copies it without its output. With `copyAll`, a button below the session copies all commands,
each one on its own line.

## Follow a run

Set `running` while the last command runs. Moving points stand in the place of its `$`, so nothing moves when it ends. Give
the output again while it grows: only its last part draws again. The codes of a terminal, for example for colors, do not show. The
block follows the cursor only in the present line, as the [Command log](command-log.md) does.

[An output that grows](../../../examples/shell-block/live.tsx)

`height` is the largest height: `small` is about 8 lines, `medium` 16 and `large` 32. Then the block scrolls. If less than
6 lines had no room, it shows all of them. With `follow`, it shows the newest line. If the reader scrolls up, the block stays there. At the end, it follows again.

## Help a screen reader

Give the session a name with `label`, for example "The build". Each command is an entry of a list. While the block scrolls,
it is a stop for the Tab key, and the arrow keys move it.

## Properties

The block also accepts the attributes of a `div`.

[ShellBlockProps](../../../../packages/ui/src/components/shell-block.tsx#ShellBlockProps)

[ShellEntry](../../../../packages/ui/src/components/shell-block.tsx#ShellEntry)
