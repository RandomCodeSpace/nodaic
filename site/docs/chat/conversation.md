---
title: Conversation
description: The list of messages, which follows a text while it grows.
order: 901
---

[A question and an answer](../../examples/conversation/basic.tsx)

Put each `Message` in one `Conversation`. The list stays at the end while a text grows. If the user scrolls
up, it stays there, and a button goes to the newest message. For events that are not a conversation, use a
[Timeline](../components/data/timeline.md).

## Show that an answer arrives

Set `state` while the answer is not complete, and when it stops or fails. Set `onRetry` for a button that
tries again.

[The four states](../../examples/conversation/states.tsx)

## Add buttons below an answer

Put `MessageActions` in `actions`. A button shows only if you give its property.

[Copy, rate and ask again](../../examples/conversation/actions.tsx)

## Show files with a message

Put [File cards](composer.md) in `attachments`. A system message has no author.

[A message with a file](../../examples/conversation/files.tsx)

## Make it clear for a screen reader

Give each message an `author`. Without one, its name is "Your message" or "Message of the assistant". A screen reader says the state when an answer starts, and the complete text
when it ends. It does not say each word. Set `label` if a page has more than one conversation.

For a long conversation, put each message in a component with `memo`.

## Properties

`Conversation` also accepts the attributes of a `div`, `Message` those of an `article`, and
`MessageActions` those of a `div`.

[ConversationProps](../../../packages/chat/src/components/conversation.tsx#ConversationProps)

[MessageProps](../../../packages/chat/src/components/message.tsx#MessageProps)

[MessageActionsProps](../../../packages/chat/src/components/message-actions.tsx#MessageActionsProps)
