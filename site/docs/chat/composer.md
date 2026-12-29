---
title: Composer
description: Where the user writes a message, adds files and sends.
order: 902
---

[A field for a question](../../examples/composer/basic.tsx)

Use it below a [Conversation](conversation.md). Enter sends, and Shift+Enter starts a line. For a text in a
form, use a [Text area](../components/forms/text-input.md).

`onSend` gets the text. The composer keeps the draft and removes it after that. To keep the draft in your
application, set `value` and `onValueChange`.

## Stop an answer

Set `running` while an answer arrives. The send button becomes a stop button, and `onStop` stops the answer.

[A button that stops](../../examples/composer/running.tsx)

## Attach files

Set `onFiles` to take files from a button, a drop or a paste. Show the files that wait with `FileCard` in
`attachments`. Your application sends them.

[Files that wait](../../examples/composer/files.tsx)

## Suggest commands and people

Put `Suggestions` around the composer. A trigger is a character such as `/` or `@` with its list. Type the
character to open the list. `onSelect` gets the value and its character.

[Commands and names](../../examples/composer/suggestions.tsx)

## Show one file

`FileCard` also shows the state of a file: a link, the part that is sent, or a fault. `progress` goes from
0 to 1.

[Three states of a file](../../examples/composer/file-card.tsx)

## Show files in one line

With `variant="line"`, a file is one low line. Use it for some files above the field, or in a message that was sent.
`preview` is a small picture. `onOpen` runs with a press on the file, and `onRemove` adds a button.

[Three files](../../examples/composer/file-line.tsx)

## Name the field

The name of the field is "Message". Set `label` if a different name is clearer: a placeholder is not a
name. In the list of suggestions, the arrow keys move, Enter or Tab selects, and Escape closes.

## Properties

`Composer` also accepts the attributes of a `form`, and `Suggestions` and `FileCard` those of a `div`.

[ComposerProps](../../../packages/chat/src/components/composer.tsx#ComposerProps)

[SuggestionsProps](../../../packages/chat/src/components/suggestions.tsx#SuggestionsProps)

[SuggestionTrigger](../../../packages/chat/src/components/suggestions.tsx#SuggestionTrigger)

[SuggestionOption](../../../packages/chat/src/components/suggestions.tsx#SuggestionOption)

[FileCardProps](../../../packages/chat/src/components/file-card.tsx#FileCardProps)
