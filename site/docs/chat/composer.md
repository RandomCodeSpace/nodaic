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

While a person writes, the composer has a thin ring in the main color. The strong line of the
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
the steps and the list of tasks. A screen reader reads the time with the name of the line, but does not say each second.
A time that counts has the same room from its first second on, so nothing beside it moves.

[What works now, and how far it is](../../examples/composer/live.tsx)

When the work ends, remove `live`. If a button of the line had the focus, the text of
the field gets it.

The point in this line is the one mark in a page that moves. So give the `Conversation` no line for the turn that runs, and use a
[Dot](../components/data/dot.md) with the tone `work` for all other work. Keep the same object in `live` while nothing changes:
then a letter in the draft does not draw the line again.

On a phone, a page often has no room for a panel with more facts. Then set `counts`: the field shows them in a second line.
Leave them out while a different part of the page shows the same facts.

## Say what waits or failed

The same line also shows a state without work. Set `tone`, and nothing in the line moves:

- `attention`: something waits for the person.
- `danger`: something did not work.
- `neutral`: something that the person does now. It has no point.

`time` is a text that stands still, for example "3m". Use it in place of `since`.

[A question, a failure and a neutral line](../../examples/composer/wait.tsx)

## Open the steps above the field

Set `detail` in `live`, for example to a [Step list](step-list.md) with a `scale`. A press on the line then opens it above the
line, on the same sheet. The line keeps its place if the field is at the lower end of the page.

[The steps above the field](../../examples/composer/steps.tsx)

The area takes up to 55 % of the window, or 60 % on a touch screen, and scrolls. While a question waits, it shares the room with the
question. In the `dock` of a `Conversation`, what `above` shows takes only its own height from the area, for example one message that
waits. The area has room for full rows only, so the first row that shows is complete.

It starts at its end and stays there while new steps come. A person who went up keeps the place. The `head` of a list stays at its upper
edge. If a person opens a step, the area scrolls until its content is in view, also if this content comes some time later. Content that is
too high starts directly below the head, with the line of its step. Escape in the area closes it, and the focus goes back to the line. Closed, it has no elements, and with a
function in `detail`, your application also does no work for it.

A screen reader says the state, the text, the time and what the line opens as the name of the line. This last word is "Steps". Set
`detailLabel` for a different one, for example "Steps of the turn". It is also the name of the area.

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

`stop` says more about the stop button: its name in `label`, for example "Stop turn", `busy` while the work stops, and in `reason`
why the person cannot stop it now. A press on the button that is off, also with a finger, shows this reason, and a screen reader hears
that the work stops.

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
`filesOff`. Without `onFiles`, there is no button, and only a drop or a paste of files says it. A paste with a text and a picture gives the text to the field and the picture to `onFiles`.

## Show something above the text

`above` takes a quoted text or a list of changes. If it is high, it scrolls.

## Ask a question

`ask` is one form for each question: a permission, a choice, a form, a password or a plan. Set `question` to the content.
It takes up to 45 % of the height of its place and scrolls in itself. While more of it is below, it says "More below" at its lower edge, and a press
goes on. Say in `live` who asks and for what: a screen reader says these words when
a new question comes, and they are the name of the group of buttons.

The field is never higher than the place that it has, so the buttons stay in view. This place is the `dock` of a `Conversation`, or
an element with a height of its own. In an element without a height, only the window is the limit.

The 45 % are of the nearest container with a size, for example a pane with `container-type: size`, or else of the window. For a
different part, set `--nd-ask-share` in your CSS, on the field or on an element around it, for example `--nd-ask-share: 0.6`.

[A choice, or an own answer](../../examples/composer/question.tsx)

The answers always have the same place: `no`, then `wider` for a yes that also counts for later, then `yes`. They take the
place of the send button, `tools`, `end` and `bar`. The stop button and `start` are at the other side. `note` has some quiet
words, for example what `wider` permits. A screen reader says them with that button, and says a new `note` when it stays the same for a second.

[A permission with a wider yes](../../examples/composer/permission.tsx)

On a phone, `wider` has a line of its own with the `note` in it. `no` and `yes` are below it, each with half of the width.

A `yes` with `type="submit"` calls `onSend` with the text. Turn this button off while the answer is not complete. Enter in the
empty field sends nothing. If a choice alone is an answer, set `canSend`, and then Enter sends it.

Enter in a field of the question itself does not send it, because a person also presses it to go on. Ctrl+Enter, or Cmd+Enter on a
Mac, presses a `yes` with `type="submit"`.

If the draft is in your application, each letter gives the `Composer` a new `question`. It draws the question again only if one of its
properties changed. So give functions that stay the same, for example the one of `useState`.

Set `field: false` if a text is no answer, for example for a password. The draft of the person stays, and `onSend` gets an
empty text.

[A password](../../examples/composer/form.tsx)

While a question waits, the text of `live` is never cut: a short one stays in one line with the other parts, and a long one goes
on in more lines over the full width. A text with `code` stays in one line, because `question` shows the complete command. If `live`
says the complete question, set `question` to `null`.

With `folds`, a press on `live` folds the question, for example to read the conversation above it. Only this line stays, and a second
press shows the question again, with all that the person chose and wrote. A new question is always open. After the question
opens, its answers take no press for half a second, so a double click on the line answers nothing. The press then opens no `detail`.

After the answer, remove `ask`, or give the next question.

## Ask one question after the other

Give each question an `id` of its own in `ask`. So a press for one question never answers the next one: for half a second after
a new `id`, the answers, the choices of the question and Enter in the text do nothing. The field then says that the question is new, and the text of the person
stays. A text that the person began before the question also needs a second press. Set `draft: 'known'` if this text belongs to the question, for example a message that the person changes: then the first press counts, after the half second. A key that is held down never answers. This is the same for a mouse, a finger and a key.

Do not make a new `id` while the same question waits. The buttons need no `key`. If the focus was in a question, it
goes to the first field of the next question, or to the text, and never to a button. So a second Enter permits nothing that nobody
read. If the same question gets different buttons, the focus stays in its place.

## Use one line

With `inline`, the text and the buttons are in one line of 44 px, for example in a panel. The line grows with the text.

[One line](../../examples/composer/inline.tsx)

With `live`, the state, the time and the words of `progress` stand at the start of this line. Give the same `live` as without `inline`.
Its `text` shows only without `progress`, and a screen reader always says it. The steps of `detail`, the `counts`, `above` and the files
have lines of their own above the text. If the field is narrower than about 30rem, or if a question waits, `live` is the top edge as
usual. If the work ends while a person types, the text stays in its place until the message goes, or until the field is empty and
without the focus.

A question has its usual form: the text is above the buttons. If the window or the pane is lower than 30rem, for example on a phone
that a person holds sideways, the text is in the line of the buttons. If they have no room in one line, for example with long words,
the usual form comes back. Make the pane a container with a size (`container-type: size`). Without it, the field knows only the
height of the window, also for the largest height of a question.

[What works now, in the foot of a panel](../../examples/pane-foot/message.tsx)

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

Set `field={false}` for a place that takes no message, for example a conversation that only shows. The text goes away, and `bar` is
the line: 44 px high, and 56 px for a finger. `above` has the words above it, and `live` still says what works now.

[A line without a text](../../examples/composer/line.tsx)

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

The field grows with the text, up to 40 percent of the visible window. The keyboard of a phone makes this part smaller.

## Choose the number of lines

The empty field has two lines, or one line in the `dock` of a `Conversation`. Set `rows` for a different number, for example 4
on a page for a new task.

[Four lines](../../examples/composer/rows.tsx)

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

[ComposerAsk](../../../packages/chat/src/components/composer-ask.tsx#ComposerAsk)

[ComposerLive](../../../packages/chat/src/components/composer-live.tsx#ComposerLive)

[ComposerProgress](../../../packages/chat/src/components/composer-live.tsx#ComposerProgress)

[SuggestionsProps](../../../packages/chat/src/components/suggestions.tsx#SuggestionsProps)

[SuggestionTrigger](../../../packages/chat/src/components/suggestions.tsx#SuggestionTrigger)

[SuggestionOption](../../../packages/chat/src/components/suggestions.tsx#SuggestionOption)

[FileCardProps](../../../packages/chat/src/components/file-card.tsx#FileCardProps)
