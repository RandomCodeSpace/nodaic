---
title: Code block
description: Lines of code or of a log, with a button that copies them.
order: 404
---

[A script](../../../examples/code-block/basic.tsx)

Use it for code, commands and logs of more than one line. For a short name in a sentence, use
[Code](code.md).

## Point to lines

Set `lineNumbers` and `marked` to show the lines that matter.

[Marked lines](../../../examples/code-block/marked.tsx)

## Color a log

Give lines of tokens with a `tone` instead of one string. The component does not highlight a language by
itself.

[A log with tones](../../../examples/code-block/tones.tsx)

## Name the block

Set `title`, for example the file name. The block is a stop for the Tab key, so that the keyboard can
scroll long lines. Do not use the color of a token as the only sign: keep the word "failed" in the text.

## Properties

The block also accepts the attributes of a `figure`.

[CodeBlockProps](../../../../packages/ui/src/components/code-block.tsx#CodeBlockProps)

[CodeToken](../../../../packages/ui/src/components/code-block.tsx#CodeToken)
