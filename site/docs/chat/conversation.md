---
title: Conversation
description: The list of messages, which follows a text while it grows.
order: 901
---

[A question and an answer](../../examples/conversation/basic.tsx)

Put each `Message` in one `Conversation`. The list stays at the end while a text grows. If the user scrolls
up, also by some pixels, the text stays there, and the list follows again only when the user is at the end. A button goes to
the newest message. While a person selects text, the list waits, and it goes to its end when the selection is gone. For events that are not a conversation, use a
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

The text is 45 rem wide at most, because long lines are difficult to read. With `width="full"`, the messages and the `dock`
take the complete width of their place, for example for code and wide tables. The space at the sides does
not change, so the text does not move to the side when a column beside it opens.

In both forms, the text, the parts between the messages, the cards of the user and the box of the field in `dock` start and
end at one line. It is 24 px from the edge or more, and 16 px on a phone. A scroll bar and a `MessageRail` change nothing of
this. Only the words of a `Welcome` start where the words in the field start.

[A report with a wide table](../../examples/conversation/full.tsx)

## Show a different view over the messages

`over` covers the messages, for example with the files of a conversation. The field in `dock` stays in use. The list keeps
its place, and no key and no press reaches it. When you take the view away, the focus goes back to where it was.

[The files of a conversation](../../examples/conversation/over.tsx)

The view has the size of the box that scrolls. If its content is higher, the content scrolls. Give the view a name and a
way to close it.

If the code of the view loads late, load it first and then give `over`, for example in `startTransition`. With a `Suspense`
around the view, the messages are covered by an empty box until the code is there.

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

The pointer on a mark shows a card with the start of the message. A press goes to the message and closes the card, so that
it covers nothing. It comes back when the pointer has left the marks. The rail is one stop for the Tab key: the arrow keys,
Page Up, Page Down, Home and End choose a message, Enter goes to it, and Escape closes the card.

The rail shows only if all of these are true:

- There are four or more messages of the user.
- The conversation is two times as high as its window, or higher.
- The place of the conversation is 36 rem (576 px) wide or more, and for a finger 56 rem (896 px). The marks
  stand in the space at the side of the text, so they are never over it. A phone has no rail.
- The place is 20 rem (320 px) high or more.

The marks are 6 to 12 px apart. If there are too many for this, one mark stands for more messages. The keys and the
pointer still find each message. A long rail does not make the scroll slower.

`time` of a message is a short text for the card, for example "14:20".

### Show the start of the answer

Two questions can be nearly the same, and the answer tells them apart. `preview` gets the `id` of a message and gives the
words for its card, as plain text. `reply` is the start of the answer. `text` takes the place of the text of the message, for
example the name of a file if the message has no words.

The rail calls `preview` one time when a card opens. It never calls it for all marks, and not while an answer grows, so the
function can look for the answer at that moment. A long text is cut after two lines. Without a `reply`, the card has only the
message. A screen reader says the start of the answer after the message.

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

The menu has the names of the buttons, and is always complete in the view. It opens also if the finger is on a file, a picture or
a link of the message, and the finger then does not press this part. If an action is off, say why with `reason` on its
`IconButton`: the menu shows it below the name. A `<time>` in `MessageActions` is a quiet line at the end of the menu.

[A long message, quiet buttons and a message on its way](../../examples/conversation/quiet.tsx)

`lines` shows exactly so many lines of a message, without a fade. "Show more" shows the rest.

## Show a message from somebody else

`from="other"` is for a message that comes in, for example from a different agent. It has a quiet grey card. The `author` stands in the
first line of the text, and the `time` at its end.

```tsx
<Message from="other" author={<Link href="/links">Link check</Link>} time={<time>10:05</time>} lines={2}>
  <p>63 links, and one is broken.</p>
</Message>
```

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

With a finger, the bar stands near the lower edge of the box, above the keyboard and the button to the end. If a handle of
the selection is there, the bar stands at the upper edge. The menu of the phone is at the
text. If your own box has something over its lower edge, set `scroll-padding-block-end` on it.

[Quote a part in the next message](../../examples/conversation/quote.tsx)

## Show files with a message

Put [File cards](composer.md) in `attachments`. A system message has no author.

[A message with a file](../../examples/conversation/files.tsx)

## Show a history of any length

`ConversationPages` is a `Conversation` that reads its messages in pages. It keeps about 150 of them in the page, reads more
when the reader comes near to an edge, and takes far ones away. The text that the reader sees does not move. Use it for
hundreds of messages or more. For a small conversation, `Conversation` is simpler and lighter.

[Reports of 1,000 days](../../examples/conversation/pages.tsx)

`read` gives one part of the history. It gets `limit`, `signal`, and one of these:

- `at: 'end'` asks for the newest items, and `at: 'start'` for the oldest ones.
- `before: id` and `after: id` ask for the items beside this one, without it. The item itself can be not in the page.
- `around: id` asks for this item with items at both sides.

The answer has `items` with the oldest first. `older` and `newer` say if the history goes on at this side. `limit` is only a
wish: give fewer items if they are large. If your server has no direct answer for `at: 'start'` or `around`, return `null`.
The list then reads page after page, shows how far it is, and the reader can stop it.

`children` is a function that gets the items and gives the rows. These rules keep the place of the reader:

- The row of an item has the same `id` as the item. If one element shows more items, for example a closed group of steps,
  write all ids in `data-nd-items`, with a space between them.
- Give each row a `key` that stays the same. If a message gets a new `id` from the server, give the item a `key` too, and
  use this one for the row.
- What comes after the messages, for example a line "Working", stands behind the rows. Show it only if `newer` is false.

### Show new messages

Give the newest messages in `live`, as your application has them now. They replace the same items of the history, and new ones
go to the end. Older ones can leave `live`: the list keeps them. If some items are missing after a lost connection, the list
sees it and reads the end again.

If items go away, call `reload()` of `control`. The list reads its page again, and the reader stays at the same place.

### Go to a message that is not in the page

`goTo()` of `control` takes the `id` of a message, reads it if necessary, lights it and gives it the focus. Its promise is
`false` if the message does not exist, or if the reader did something else in the meantime.

If you do not know the `id`, give a function. It gets the items of a page and returns the `id`, or `'older'` or `'newer'` to go
on at this side, or `null` if there is no such message. It looks at 40 pages at most.

A `MessageRail` in this list needs no `onGo`: the list reads the message.

### Come back to the same place

Set `memory` to the name of the conversation, for example its `id`. The reader who comes back sees the same message at the same
place, as long as the page of the browser is open. A different name starts a different conversation.

Home goes to the first message, and End to the newest one. Set `sizeOf` if some items are very large: the list then keeps
at most 4 MB.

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

`Conversation` and `ConversationPages` also accept the attributes of a `div`, `Message` those of an `article`, and
`MessageActions` and `MessageRail` those of a `div`.

[ConversationProps](../../../packages/chat/src/components/conversation.tsx#ConversationProps)

[ConversationPagesProps](../../../packages/chat/src/components/conversation-pages.tsx#ConversationPagesProps)

[ConversationPagesControl](../../../packages/chat/src/components/conversation-pages.tsx#ConversationPagesControl)

[PageRequest](../../../packages/chat/src/components/page-engine.ts#PageRequest)

[Page](../../../packages/chat/src/components/page-window.ts#Page)

[PageItem](../../../packages/chat/src/components/page-window.ts#PageItem)

[MessageProps](../../../packages/chat/src/components/message.tsx#MessageProps)

[ConversationControl](../../../packages/chat/src/components/conversation.tsx#ConversationControl)

[SelectionBarProps](../../../packages/chat/src/components/selection-bar.tsx#SelectionBarProps)

[SelectionAction](../../../packages/chat/src/components/selection-bar.tsx#SelectionAction)

[MessageRailProps](../../../packages/chat/src/components/message-rail.tsx#MessageRailProps)

[RailMessage](../../../packages/chat/src/components/message-rail.tsx#RailMessage)

[MessageActionsProps](../../../packages/chat/src/components/message-actions.tsx#MessageActionsProps)
