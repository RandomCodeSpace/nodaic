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

## Put it over a conversation

With `raised`, the composer has a larger shadow, because it lies over the page.

While a person writes, the composer has a thin ring in the main color with a soft light around it. The strong line of the
focus shows only if a key brought the focus here, for example Tab. Nothing changes its size.

[A field over the page](../../examples/composer/raised.tsx)

## Choose the size of the draft

The draft becomes a message, so it has the letters and the lines of a message. In the `dock` of a `Conversation`, it follows
the `size` of the conversation. For a large field that is alone on a page, set `size="large"`.

## Stop an answer

Set `running` while an answer arrives. The send button becomes a red stop button of the same size, and `onStop` stops the answer.

[A button that stops](../../examples/composer/running.tsx)

With `sendWhileRunning`, the user can also write the next message. The two buttons are then side by side.

## Show what works now

`live` puts a line at the top edge of the field while something works: one word for the state, what it works on, and the time
since the start. `progress` adds a small bar with its words at the end. Each of the two can be a button, for example to show
the steps and the list of tasks.

[What works now, and how far it is](../../examples/composer/live.tsx)

If the work waits for the person, for example for an answer, set `tone` to `attention`: the point then stands still, and the
line has the color of what needs a person. When the work ends, remove `live`. If a button of the line had the focus, the text of
the field gets it.

The point in this line is the one mark in a page that moves. So give the `Conversation` no line for the turn that runs, and use a
[Dot](../components/data/dot.md) with the tone `work` for all other work. Keep the same object in `live` while nothing changes:
then a letter in the draft does not draw the line again.

On a phone, a page often has no room for a panel with more facts. Then set `counts`: the field shows them in a second line.
Leave them out while a different part of the page shows the same facts.

## Open the steps above the field

Set `detail` in `live`, for example to a [Step list](step-list.md) with a `scale`. A press on the line then opens it above the
line, on the same sheet. The line keeps its place if the field is at the lower end of the page.

[The steps above the field](../../examples/composer/steps.tsx)

The area takes up to 55 % of the window, or 60 % on a touch screen, and scrolls. It starts at its end and stays there while new
steps come. A person who went up keeps the place. The `head` of a list stays at its upper edge. If a person opens a step whose
content is below the lower edge, the area scrolls until this content is there. Escape in the area closes it, and the focus goes back to the line. Closed, it has no elements, and with a
function in `detail`, your application also does no work for it.

A screen reader says the state, the text and the time as the name of the line. Give the area a short name in `detailLabel`, for
example "Steps of the turn".

Set `defaultOpen`, or `open` with `onOpenChange` to control it. If the press shows something at a different place, use
`onOpen` in place of `detail`, say in `openLabel` what the press does, and set `open` to say if it is open now.

## Give a second way to send

`sendOptions` adds a menu to the send button. Ctrl+Enter, or Cmd+Enter on a Mac, does the first option. Each option
has its own `onSend`.

[Send at once, or put it in the queue](../../examples/composer/queue.tsx)

## Say why a message cannot go out

Without `canSend`, a text or a file is necessary. Set `canSend` if your application knows it better, and say why in
`reason`. The user sees the reason at the button, and after Enter. While a message goes out, set `busy`.

[No connection, and no files](../../examples/composer/off.tsx)

## Turn the complete field off

Set `disabled` for a view that takes no messages, for example an old conversation. The field then has the quiet ground of
each field that is off. It takes no words and no files, and a screen reader says that it is off. Your own buttons in it still
work, for example a menu. Say in `placeholder` why it is off, and in `reason` for the send button.

[A conversation that takes no messages](../../examples/composer/disabled.tsx)

To turn off only the sending, use `canSend`: the person can then still write.

## Attach files

Set `onFiles` to take files from a button, a drop or a paste. Show the files that wait with `FileCard` in
`attachments`. Your application sends them. There, a `FileCard` is lower, flat and as wide as its content.

[Files that wait](../../examples/composer/files.tsx)

A note is over the field while the user drags a file over it. If the composer takes no files now, say why in
`filesOff`. A paste with a text and a picture gives the text to the field and the picture to `onFiles`.

## Ask a question above the text

`above` takes a quoted text, a question or a list of changes. If it is high, it scrolls. With `hide="text"`, only the
question and the buttons are there, and with `hide="all"` only the question. The draft of the user stays.

[A question that waits for an answer](../../examples/composer/question.tsx)

If only a part of it must scroll, for example the options below the question, set `aboveScroll={false}`. A
[Scroll area](../components/layout/scroll-area.md) in it then gets the room that is left. With `inline`, a short answer and
the buttons share one row while there is room.

[A question with many options](../../examples/composer/inline.tsx)

## Add tools below the text

The buttons are always in one line. You decide what happens if there is no room:

- `start` gets narrower. Put a long text in a `Text` with `lines={1}`, so that it ends with three points.
- `tools` go into a menu, the last one first. Put the most important tool first. Each one has a `button` for the line
  and an `item` for the menu.
- `end` and the send button keep their place.

[A model and three tools](../../examples/composer/tools.tsx)

## Make your own line

`bar` takes the place of the complete line, with all buttons of the composer. Use it if the send button changes its name or
has a menu of its own. A button with `type="submit"` in it sends. Enter, a drop and a paste work as before, and the
composer still says why a message cannot go out.

[A line with its own buttons](../../examples/composer/bar.tsx)

## Suggest the next text

An empty field shows `ghostText`, in two lines or less. The right arrow key or End takes the complete text, and so does a
press on the arrow. The suggestion is in italics, so it differs from a `placeholder`. A screen reader says all of it.

[A suggestion for the next step](../../examples/composer/ghost.tsx)

## Suggest commands and people

Put `Suggestions` around the composer. A trigger is a character such as `/` or `@` with its list. Type the
character to open the list. `onSelect` gets the value and its character.

[Commands and names](../../examples/composer/suggestions.tsx)

An option can have a `mark`, a `group` and a different `text`. While your application looks for options, set `loading`.

## Mark words in the text

`marks` gets the text and gives back the parts with a color behind them. Keep the function outside of the component.

[A command and a name](../../examples/composer/marks.tsx)

## Control the text area

`textArea` is for the text area itself: a `ref`, an `id`, `readOnly`, `aria-…`, `onSelect`, `onFocus` and others. Its
`onKeyDown` gets each key first. Call `preventDefault()` to stop the work of the composer.

```tsx
<Composer
  onSend={send}
  textArea={{
    ref: area,
    onKeyDown: (event) => {
      if (event.key === 'ArrowUp' && event.currentTarget.value === '') editLastMessage();
    },
  }}
/>
```

The field starts with two lines and grows with the text, up to 40 percent of the visible window. The keyboard of a phone
makes this part smaller.

## Show one file

`variant` is the form of a file. `card` is for a message, and `compact` is for files that wait on a card. Without it, a file
has the correct form for its place. In the `attachments` of a `Composer`, this is `compact`: a small tile with an icon, the
name, and `size` below it. All files have one width there, so their names stand below each other.

`FileCard` also shows the state of a file: a link, the part that is sent, or a fault. `progress` goes from
0 to 1.

With `href`, a press opens the file. Set `target="_blank"` to open it in a new tab, and not over your application. A screen
reader says that.

[Three states of a file](../../examples/composer/file-card.tsx)

## Show files in one line

With `variant="line"`, a file is one low line. Use it for some files above the field, or in a message that was sent.
On a narrow screen, a long name takes two lines, and the end of the name always shows.
`preview` is a small picture. `onOpen` runs with a press on the file, and `onRemove` adds a button.

[Three files](../../examples/composer/file-line.tsx)

## Name the field

The name of the field is "Message". Set `label` if a different name is clearer: a placeholder is not a
name. In the list of suggestions, the arrow keys move, Enter or Tab selects, and Escape closes.

## Properties

`Composer` also accepts the attributes of a `form`, and `Suggestions` and `FileCard` those of a `div`.

[ComposerProps](../../../packages/chat/src/components/composer.tsx#ComposerProps)

[SendOption](../../../packages/chat/src/components/composer.tsx#SendOption)

[ComposerTool](../../../packages/chat/src/components/composer-tools.tsx#ComposerTool)

[ComposerMark](../../../packages/chat/src/components/composer-field.tsx#ComposerMark)

[ComposerLive](../../../packages/chat/src/components/composer-live.tsx#ComposerLive)

[ComposerProgress](../../../packages/chat/src/components/composer-live.tsx#ComposerProgress)

[SuggestionsProps](../../../packages/chat/src/components/suggestions.tsx#SuggestionsProps)

[SuggestionTrigger](../../../packages/chat/src/components/suggestions.tsx#SuggestionTrigger)

[SuggestionOption](../../../packages/chat/src/components/suggestions.tsx#SuggestionOption)

[FileCardProps](../../../packages/chat/src/components/file-card.tsx#FileCardProps)
