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
it. `dock` stands below the box that scrolls, for example a [Composer](composer.md). When the field grows, the box gets
smaller and the last message stays above it. Keys and presses in the field do nothing in the list.

[Older messages and a field](../../examples/conversation/dock.tsx)

- `newMessages` is a number in the button to the end. `toEndButton` shows or hides this button.
- `onAtEndChange` says if the reader is at the end.
- `scrollRef` gives the box that scrolls.

## Use the complete width

The text is 46 rem wide at most, because long lines are difficult to read. With `width="full"`, the messages and the `dock`
take the complete width of their place, for example for code and wide tables. In a wide place, there is more space at the
sides, and a `MessageRail` has its room there.

[A report with a wide table](../../examples/conversation/full.tsx)

## Show a different view over the messages

`over` covers the messages, for example with the files of a conversation. The field in `dock` stays in use. The list keeps
its place, and no key and no press reaches it. When you take the view away, the focus goes back to where it was.

[The files of a conversation](../../examples/conversation/over.tsx)

The view has the size of the box that scrolls. If its content is higher, the content scrolls. Give the view a name and a
way to close it.

## Go to a message

`control` gives two functions. `toEnd()` goes to the end, for example after the user sent a message. `goTo()` goes to a
message, to an element in it or to a `Range`, and lights it.

[Two places in a conversation](../../examples/conversation/go-to.tsx)

## Show the messages of the user at the side

Set a `MessageRail` as `rail`. It has one thin mark for each message of the user, and the mark of the present one is
longer. Give it the `id` and the text of each of these messages, in the same order. The `Message` has the same
`id`.

The example opens a window, because the text of this page leaves no room for the rail.

[The questions of a long report](../../examples/conversation/rail.tsx)

The pointer on a mark shows a card with the start of the message. A press goes to the message. The rail is one stop for
the Tab key: the arrow keys, Page Up, Page Down, Home and End choose a message, Enter goes to it, and Escape closes the
card.

The rail shows only if all of these are true:

- There are four or more messages of the user.
- The conversation is two times as high as its window, or higher.
- The place of the conversation is 36 rem (576 px) wide or more, and for a finger 56 rem (896 px). The text leaves a side free
  for the marks, so they are never over it. A phone has no rail.
- The place is 20 rem (320 px) high or more.

The marks are 6 to 12 px apart. If there are too many for this, one mark stands for more messages. The keys and the
pointer still find each message. A long rail does not make the scroll slower.

`time` of a message is a short text for the card, for example "14:20".

### Load a message that is not in the page

If only a part of a long history is in the page, give the rail all messages of the user, and set `onGo`. The rail calls it
for a message that is not in the page. Load the messages around it, scroll to it, and return a promise.

[A report of 400 days](../../examples/conversation/rail-far.tsx)

- While the promise runs, the mark of this message waits, and a screen reader says it.
- With `true`, the message is there. With `false` or an error, the old mark comes back.
- If the user chooses a different message, `signal` of the first one is aborted. Then do not scroll for it.

The present mark is the last message of the user above the visible part. If no message of the user is in the page, say it
with `present`.

### Use the rail without a Conversation

For a box of your own, put the rail beside it, in an element with `position: relative`. `view` is the ref of the box that
scrolls, `list` is the ref of the element with the messages, and `atEnd` says that the reader is at the end of the newest
message.

```tsx
<div className="history">
  <div ref={view} className="history-view" onScroll={readPlace}>
    <div ref={list}>{messages}</div>
  </div>
  <MessageRail messages={questions} view={view} list={list} atEnd={atEnd} onGo={load} />
</div>
```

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

With a finger, the bar stands at the lower edge of the box, above the keyboard. The menu of the phone is at the
text. If your own box has something over its lower edge, set `scroll-padding-block-end` on it.

[Quote a part in the next message](../../examples/conversation/quote.tsx)

## Show files with a message

Put [File cards](composer.md) in `attachments`. A system message has no author.

[A message with a file](../../examples/conversation/files.tsx)

## Control the place of the reader yourself

Most applications do not need this. If your application already has its own rules for the scroll position, set
`place="own"`. The `Conversation` then shows the same parts, but it never scrolls: it does not follow the end, and it does
not hold the text while messages come in above it.

[A list with its own place](../../examples/conversation/own.tsx)

- `atEnd` says that the reader is at the end of the newest message. Without it, the button to the end shows.
- `onToEnd` runs when the user presses this button. After it, the box that scrolls has the focus.
- All attributes except `className` are on the box that scrolls, for example `onScroll`, `onWheel` or `aria-busy`.
- `scrollRef` gives this box, and `listRef` gives the element with the messages.
- A `MessageRail` with `onGo` asks for each message, also for one that is in the page.
- The box gets smaller when the field in `dock` grows. To stay at the end, look at the size of the box also, for example
  with a `ResizeObserver`.

`control` and `onAtEndChange` are only for the normal form. A screen reader says a new message only while `atEnd` is true,
so that it does not say the pages of an old history.

## Make it clear for a screen reader

Give each message an `author`. Without one, its name is "Your message" or "Message of the assistant". A screen reader says the state when an answer starts, and the complete text
when it ends. It does not say each word. Set `label` if a page has more than one conversation.

The list has the focus after a press in it, so that the keys scroll it. A line around it shows only if the focus came with
a key.

## Keep a long conversation fast

Put each message in a component with `memo`. The browser does not draw a message that is far away. If one message is very
high, set the attribute `data-nd-skip` on each of its large parts, and the browser also leaves these out.

## Properties

`Conversation` also accepts the attributes of a `div`, `Message` those of an `article`, and
`MessageActions` and `MessageRail` those of a `div`.

[ConversationProps](../../../packages/chat/src/components/conversation.tsx#ConversationProps)

[MessageProps](../../../packages/chat/src/components/message.tsx#MessageProps)

[ConversationControl](../../../packages/chat/src/components/conversation.tsx#ConversationControl)

[SelectionBarProps](../../../packages/chat/src/components/selection-bar.tsx#SelectionBarProps)

[SelectionAction](../../../packages/chat/src/components/selection-bar.tsx#SelectionAction)

[MessageRailProps](../../../packages/chat/src/components/message-rail.tsx#MessageRailProps)

[RailMessage](../../../packages/chat/src/components/message-rail.tsx#RailMessage)

[MessageActionsProps](../../../packages/chat/src/components/message-actions.tsx#MessageActionsProps)
