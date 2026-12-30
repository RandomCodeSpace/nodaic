---
title: Conversation
description: The list of messages, which follows a text while it grows.
order: 901
---

[A question and an answer](../../examples/conversation/basic.tsx)

Put each `Message` in one `Conversation`. The list stays at the end while a text grows. If the user scrolls
up, it stays there, and a button goes to the newest message. For events that are not a conversation, use a
[Timeline](../components/data/timeline.md).

## Load older messages and keep the field in view

Put a button for older messages in `start`. The text that the user reads keeps its place while messages come in above
it. `dock` stands over the lower edge, for example a [Composer](composer.md). The last message ends above it, and an
element that gets the focus does not go behind it.

[Older messages and a field](../../examples/conversation/dock.tsx)

- `newMessages` is a number in the button to the end. `toEndButton` shows or hides this button.
- `onAtEndChange` says if the reader is at the end.
- `scrollRef` gives the box that scrolls.

## Go to a message

`control` gives two functions. `toEnd()` goes to the end, for example after the user sent a message. `goTo()` goes to a
message, to an element in it or to a `Range`, and lights it.

[Two places in a conversation](../../examples/conversation/go-to.tsx)

## Show that an answer arrives

Set `state` while the answer is not complete, and when it stops or fails. Set `onRetry` for a button that
tries again. A message of the user that the server does not have yet has the state `sending`. Its line then has gaps, and
its height stays the same.

[The four states](../../examples/conversation/states.tsx)

## Add buttons below an answer

Put `MessageActions` in `actions`. A button shows only if you give its property.

[Copy, rate and ask again](../../examples/conversation/actions.tsx)

## Make long conversations quiet

With `actionsPlace="over"`, the buttons take no room. They show with the pointer and with the focus. On a touch screen, a
long press on the message opens them as a menu. `cut` cuts a high message, and "Show all" shows the rest.

[A long message, quiet buttons and a message on its way](../../examples/conversation/quiet.tsx)

## Make the text easy to read

`size="large"` gives larger letters and more space between the lines, for answers that people read for a long time. Set it
on the `Conversation` for all messages, or on one `Message`. For a [Prose](../components/text/prose.md) in a message, set
`size="large"` there too: the two look the same.

[Long answers](../../examples/conversation/large.tsx)

## Quote a part of an answer

`SelectionBar` shows buttons at a selected text. `within` is the box with the text. Each action gets the text, its place
and its message. The text stays selected.

With the keyboard, `Tab` goes from the text to the first button. After the last button, it goes on behind the text. `Escape`
closes only the bar and gives the focus back. The page gets the next `Escape`.

[Quote a part in the next message](../../examples/conversation/quote.tsx)

## Show files with a message

Put [File cards](composer.md) in `attachments`. A system message has no author.

[A message with a file](../../examples/conversation/files.tsx)

## Make it clear for a screen reader

Give each message an `author`. Without one, its name is "Your message" or "Message of the assistant". A screen reader says the state when an answer starts, and the complete text
when it ends. It does not say each word. Set `label` if a page has more than one conversation.

## Keep a long conversation fast

Put each message in a component with `memo`. The browser does not draw a message that is far away. If one message is very
high, set the attribute `data-nd-skip` on each of its large parts, and the browser also leaves these out.

## Properties

`Conversation` also accepts the attributes of a `div`, `Message` those of an `article`, and
`MessageActions` those of a `div`.

[ConversationProps](../../../packages/chat/src/components/conversation.tsx#ConversationProps)

[MessageProps](../../../packages/chat/src/components/message.tsx#MessageProps)

[ConversationControl](../../../packages/chat/src/components/conversation.tsx#ConversationControl)

[SelectionBarProps](../../../packages/chat/src/components/selection-bar.tsx#SelectionBarProps)

[SelectionAction](../../../packages/chat/src/components/selection-bar.tsx#SelectionAction)

[MessageActionsProps](../../../packages/chat/src/components/message-actions.tsx#MessageActionsProps)
