---
title: Code block
description: Lines of code or of a log, with a button that copies them.
order: 404
---

[A script](../../../examples/code-block/basic.tsx)

Use it for code, commands and logs of more than one line. For a short name in a sentence, use
[Code](code.md). For a complete file, use [CodeFiles](../data/code-files.md).

## Point to lines

Set `lineNumbers` and `marked` to show the lines that matter. With `wrap`, a long line goes on below its code, and the space below its number
stays free.

[Marked lines](../../../examples/code-block/marked.tsx)

## Color the code

The component does not read a language. Give it lines of tokens from your highlighter, and a `kind` for each token. The
look has a color for each kind.

[A function](../../../examples/code-block/kinds.tsx)

| Kind | What it is for |
| --- | --- |
| `comment` | A comment, or the output of a command |
| `keyword` | A word of the language |
| `string`, `number` | A value |
| `name` | A type or a function |
| `heading` | A title in a text |
| `added`, `removed` | A line of a change |

For a log, give a `tone` to the words that matter. Do not use a color as the only sign: keep the word "failed" in the
text.

[A log with tones](../../../examples/code-block/tones.tsx)

## Show a command

`variant="quiet"` is for a command in a card or in a sentence of a chat. Without a `title`, there is no line above the
code. Lines that wrap leave room for it only in the first line. With `copy="hover"`, the button shows at the pointer or the focus. A touch screen always shows it.

[A command in a card](../../../examples/code-block/command.tsx)

`wrap` breaks a long line only at spaces, so that `rm -f` stays together. A longer word scrolls. For an output, set
`wrap="anywhere"`: a longer word breaks too, and nothing scrolls to the side.

Give the code a name with `label` if there is no visible title, for example "The command for the release". A screen reader
reads it. Without both, the name is "Code".

With `copyText`, the button copies a different text, for example the command without its `$`. If a page has some
blocks, name each button with `copyLabel`.

## Show a long text

`height` is the largest height: `small` is about 8 lines, `medium` 16 and `large` 32. Then the block scrolls. If less than
6 lines had no room, the block shows all of them. To cut the text and open it with a button, put the block in a [ShowMore](../layout/show-more.md).

[A log that scrolls](../../../examples/code-block/log.tsx)

A soft edge shows that there is more above or below.

With `follow`, the block shows the newest line while the text grows. If the reader scrolls up, the block stays there. At
the end, it follows again.

[An output that grows](../../../examples/code-block/follow.tsx)

While a text grows, only its last part draws again. For lines of tokens, keep the array of a line that did not change.

## Use the keyboard

While the code scrolls, the block is a stop for the Tab key. The arrow keys move it then.

## Properties

The block also accepts the attributes of a `figure`.

[CodeBlockProps](../../../../packages/ui/src/components/code-block.tsx#CodeBlockProps)

[CodeToken](../../../../packages/ui/src/components/code-token.tsx#CodeToken)
