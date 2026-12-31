---
title: Command log
description: Commands with their output, as in a terminal. Fast for outputs of many thousand lines.
order: 404
---

[Commands and a line for the next one](../../../examples/command-log/basic.tsx)

Use it for the commands of a session that a person follows, for example in the panel of a
[Workspace](../layout/workspace.md). Each command stays at the top while its output scrolls. The log fills its place and scrolls
by itself, so give this place a height. For a short run of commands in a text, use a [Shell block](shell-block.md).

## Give the commands

Each entry has an `id`, a `command` without the `$`, and its `output`, as one text or as a list of lines. `state` is `running`,
`done`, `failed` or `stopped`, and `result` is a short text at the end of the head, for example "exit 1, 0.3 s".
Without a `result`, the head says "failed" or "stopped".
A long command shows all its lines where it starts, and one line while it stays at the top.

Words of your application are not a part of the output. `note` stands above it, for example "Earlier output was dropped.", and
`problem` below it, for example "The connection closed before the command finished." No copy has them.

[Words above and below an output](../../../examples/command-log/words.tsx)

The output is a plain text. If it has the codes of a terminal, for example for colors, nobody sees them and no copy has them. Of a
line that the program writes again and again, for example a bar that grows, the log shows only the last state. A backspace takes
the letter before it away, and a bell does not show. The log follows the cursor only in the present line: if a program goes up and
writes earlier lines again, the old ones stay.

`actions` are your buttons below the output of the last command. "Copy" comes after them and copies all of this output.

## Follow a command

[10,000 lines that come while you look](../../../examples/command-log/live.tsx)

While a command runs, give its longer output again. Only the last lines draw again, and only the lines near the reader are in the
page. So 50 commands with 10,000 lines each are as fast as one. Give a new list for new lines, and do not change the old one.
Keep the same `output` for each command that did not change. For a long output, a list of lines
is better than one text: a new line then costs half as much.

The log starts at its end and follows it. If the reader goes up, it stays there, and at the end it follows again. After a person
started a command, call `control.current.toEnd()`.

While a person selects text in the log, new lines do not move it. When the selection is gone, the log goes to its
end and follows it again, if the reader did not scroll.

## Add a line for a command

`CommandPrompt` is the line where a person types the next command. Put it in a [PaneFoot](../layout/pane.md#add-a-foot). It calls
`onRun` when the person presses Enter. Your application keeps the text in `value`, so it can also bring back an old command.

## Help a screen reader

Give the log a name with `label`. A screen reader hears the end of a command with its state and its `result`, and not each new
line. It also hears the `problem` one time, at the end of the command. The log is a stop for the Tab key, and the arrow keys scroll it. The output goes from left to right in each language.

The search of the browser finds only the lines near the reader. Ctrl+A in the log selects the log, and a copy then has all
commands and all lines of their outputs.

## Properties

The log also accepts the attributes of a `div`, and the prompt those of an `input`.

[CommandLogProps](../../../../packages/ui/src/components/command-log.tsx#CommandLogProps)

[CommandEntry](../../../../packages/ui/src/components/command-log-plan.ts#CommandEntry)

[CommandLogControl](../../../../packages/ui/src/components/command-log.tsx#CommandLogControl)

[CommandPromptProps](../../../../packages/ui/src/components/command-log.tsx#CommandPromptProps)
