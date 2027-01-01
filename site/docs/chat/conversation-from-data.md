---
title: Conversation from data
description: A complete conversation from one list of data. It draws only what is new and near the view.
order: 911
---

[A question, the steps and the answer](../../examples/conversation-data/basic.tsx)

You give one list of `entries`, and the conversation does the rest: the form of the text, the steps, the menus, the search,
the keys and the place of the scroll. It draws only what is near the view, so a conversation with thousands of messages opens
as fast as a short one. A new list with the same content draws nothing. So your application needs no `memo` and no list of its
own.

It is in `@nodaic/chat/next`. A later version puts it in the place of the [Conversation](conversation.md) with elements. Until
then, both are there, but do not mix their parts.

```tsx
import { Conversation, type Entry } from '@nodaic/chat/next';
import { markdown } from '@nodaic/chat/markdown';
```

It needs a place with a height, for example a part of a [Workspace](../components/layout/workspace.md).

## Say what was said and done

Each entry has a `kind` and an `id`. The `id` stays the same for the same entry in each new list.

| `kind` | What it is |
| --- | --- |
| `user` | A message of the person, with its files. `state` says that it is on its way or did not arrive |
| `incoming` | A message from somebody else, for example from an agent or a service. `sender` says who wrote it |
| `answer` | Words of the assistant |
| `turn` | One line for all the work of a turn. It opens the `steps` |
| `step` | One thing that the assistant did, for example a command or a file |
| `asked` | A question of the assistant that has its answer |
| `line` | News, for example that something failed. With `border`, it is a border between two parts |
| `own` | Something that only your application knows. `own` of the conversation draws it |

The words of an answer get their form from `format`, for example [`markdown`](markdown.md). Without it, they are plain words.
`userFormat` is the same for the words of a person. Give an object that stays the same, and not a new one for each drawing.

## Show the pictures of a message

A file with `picture` shows this address as a small picture. A press shows it large, with the other pictures of the message before
and after it. In a [Viewer place](../components/layout/viewer-place.md), the head has the `name` and the `detail` of the file.
`fileName` and `facts` are for other words there, and `original` and `download` add their links.

With `opens`, a press is an action with the `id` of the file, and your application shows the picture.

A file that is no picture is a button, or a link with `href`. If nobody can open it, set `opens: false`: then it is a text.

## Show some lines of a message

With `messageLines`, a message of the person shows exactly so many lines, and "Show more" opens the rest. All paragraphs and lists in
it count as one text. A message stays open while it is not in the page, and with `memory` also until the next visit. It opens by
itself if the Tab key goes to a link in the hidden part, or if the [search](#search) finds something there. Your application opens
one with `open(id)` of the `control`.

If a message is `shortened`, the button for the rest of it comes only when the lines are open.

## Show a message from somebody else

An `incoming` message is for an agent, a different conversation or a service that writes into this one. The `sender` stands in the
first line of the text, and the `time` at its end. Its card is grey, and not in the color of the person. `messageLines` is for it too.
A screen reader says "Message from" and the name.

[A message from an agent](../../examples/conversation-data/incoming.tsx)

With `opens` or `href`, the name of the sender is a button or a link. A press on it is the action `sender`. `detail` is for a few words
after the time. `state: 'failed'` and a `note` say that the message did not arrive.

## Let an answer grow

Give the text of a growing answer as a source of `createTexts`. A new word then draws only the last paragraph, and not your
page. `end` says that the answer is complete.

[An answer that grows](../../examples/conversation-data/growing.tsx)

The list stays at the end while the answer grows. If the reader scrolls up, the text stays there, and a button goes to the end.

## Show the steps

`steps` of a turn are closed at first. `open` opens a turn or a step until the person closes it. A step can have steps too, for
example the ones of an agent. A `line`, a `turn` or an `own` entry can stand between steps.

With a `scale` in the turn and a `bar` in each step, the steps show when they were at work. `head` is a line above them with the
ends of the scale. A narrow conversation, for example on a phone, has no bars.

[Steps with bars](../../examples/conversation-data/bars.tsx)

If an entry has `opens`, it opens, and `detail` gives its content. The list asks for it only while the entry is open and near
the view, so load the content there. If one entry has a fault, for example in `own`, `detail` or a rule for its
words, only this one part says so. All others stay.

`own` and `detail` draw again only when their entry has other values. If they show something that is not in the entry, for
example a file that arrives later, give a component that reads it itself.

`result` says in a few words how a step ended. `failed` is the part of it that went wrong, in red, and `added` and `removed` are
the changed lines, in green and red.

`below` is one line under a step that runs, for example the last line of the output of a command. Give it a source of
`createTexts`, and a new line draws no component.

`ConversationSteps` shows the same steps without a conversation around them, for example as the `detail` of the live line of a
[Composer](composer.md#open-the-steps-above-the-field) while the turn runs. It draws only a step that changed. Of a long list, it
shows the end first.

[Steps above the message field](../../examples/conversation-data/steps.tsx)

## Add actions

`actions` gives what a person can do with an entry of each kind. The list asks for the entries near the view, so make it cheap:
for example, give `copies` as a function. An entry without actions has no menu and no button for it. An action with an `icon` and
`inRow` is a small button at the entry, and all of them are in its menu: with a right click, a long press or the key for the menu.

The buttons for the last answer of a turn stand in the line of its `turn`, and come when the pointer is on the answer. So give the
actions of this answer, for example "Copy", to the `turn`. An answer before it has its own buttons just below its words. A right
click on them stays the one of the browser.

`onAction` gets each press that needs your application. An action with `copies` or `href` does its work itself, so it is not
there.

| Press | First value |
| --- | --- |
| An action without `copies` and `href` | Its `value` |
| `fix` of a message or a line, for example "Try again" | Its `value` |
| A part of a turn, or a file | Its `id` |
| The subject of a step with `subjectOpens` or `subjectHref` | `subject` |
| Words of an answer in `marks` | The `id` of the mark |
| "Show all" of a message with `shortened` | `showAll` |

The second value is the entry. The third one has the `target` of the press, for example to open a
[Popover](../components/overlays/popover.md) there.

With `href`, a file of a message is a link, so a person can also open it in a new tab. `subjectHref` does the same for the subject
of a step, and `subjectTitle` is its tip, for example the complete path.

## Use the keyboard

The steps of a turn are one stop of the Tab key. Up and Down go from step to step, Home and End to the first and the last one,
and Left and Right go through the buttons of a step. A press on Tab goes on to the toolbar of the step, and then out of the list.

When an entry or its button goes away, the focus goes to what is in its place, and never to the start of the page.

## Load a long history

`older` and `newer` say if there is more at an end. With `state: 'more'`, the list calls `onLoad` when the reader goes to this end
and comes near it, and also until the list fills its place. Say `loading` while it runs and `failed` if it did not work: then
there is a button that tries again, and `error` says why. If you do nothing, the list asks again when the reader goes on. With
`words`, the end has a button that loads more. The text that a person reads keeps its place when more messages come in.

`onLoad` gets the reason: `move` if the reader goes there, `press` for a button, `search` for a search, and `fill` if the list
only fills its place. After a return to the end, the list asks for no older page until the reader moves again. So you can stop
the one that is on its way.

If an application keeps only some pages, the end of the list is not always the newest message. While `newer` is there, the list
does not follow its end, and the button to the newest message shows. `onStart` of `older` gets the Home key: load the first page,
and the list goes to its start when `older` is gone.

`onLatest` is the same for the button to the newest message and the End key: load the last page there. Without it, they go to the
end of what is loaded, and the reader stays there when the next page comes.

## Go to an entry

`control` is a ref. `goTo` goes to an entry, also to a step in a closed turn: it opens the turn. The entry lights up for a
moment. It gives `false` if the list does not have the entry. Then load its part of the history, and call it again. `toEnd` goes
to the end, `open(id)` opens an entry, and `open(id, false)` closes it.

While the part with the entry loads, give `over`, for example a text that says so. It covers the list and does not scroll with it. The
field in `dock` stays in use. `goTo` works below it, so take `over` away when the entry is there.

## Show marks at the side

With `rail`, a long conversation has thin marks at its side, one for each message of the person. A card shows the start of the
message and of the last answer to it, and a press goes there. The marks need room beside the text, so a phone has none. The page
loads their code after the conversation.

[Marks at the side](../../examples/conversation-data/rail.tsx)

If `entries` has only a part of the history, give all messages of the person as `messages`, and load the missing ones in `onGo`.
Give `true` when they come. The list then goes to the message as soon as `entries` has it, and until then its mark waits.

```tsx
<Conversation entries={entries} rail={{ messages, onGo: (id, { signal }) => loadPartWith(id, signal) }} />
```

## Search

The search of a browser finds only what is near the view. So the conversation has a search of its own, and `openFind` of the
`control` opens it. With `search="keys"`, Ctrl+F and Cmd+F open it too, and a second press opens the search of the browser.

It looks in all entries. If `older` or `newer` says that there is more, it loads one part after the other, and until the last one
the count has a plus: "3 of 41+". The place in view stays.

It also finds words in closed turns, and opens them. At the end of the search, they close again. Only the one with the last place
stays open. The search does not know what your application draws with `own` and `detail`.

Ctrl or Cmd with A and then C copies the complete conversation, and not only what is near the view. It has the words of the
messages and answers, the names of the files, and the steps of the turns that are open.

## Print

The print of the browser has the complete conversation, over as many pages as it needs, and no field. After it, the reader is at
the same place. In a `Workspace`, the panes at the side are not on the paper.

## Keep the place

With a name in `memory`, the conversation keeps its place and what is open until the next visit in this page. To keep the open
entries for longer, give `{ name, read, write }`.

To keep the place for longer, read `place()` of the `control`, for example when the page goes away, and give it back as `place`. It
is plain data: `'end'`, or an entry and how far it went up. If `entries` does not have this entry yet, the list goes there as soon
as it comes, but not after the reader moved. Until then, it calls no `onLoad`, and `place()` still gives this place. So load the
page with the entry yourself.

```tsx
const [place] = useState(() => readPlace(id));
useEffect(() => {
  const keep = () => writePlace(id, control.current?.place());
  window.addEventListener('pagehide', keep);
  return () => window.removeEventListener('pagehide', keep);
}, [id]);

return <Conversation control={control} place={place} entries={entries} />;
```

The conversation reads `place` and `memory` one time, at its start. If the same place in your page shows a different conversation,
give it a `key`, for example `<Conversation key={id} />`.

An application can also [keep the page itself](../start.md#keep-a-page-for-its-next-visit).

## Say news to a screen reader

If a page has more than one conversation, give each one a `label`.

A screen reader hears each finished answer that comes while the person is there, also one that comes complete, and each turn that
fails. It does not hear the entries of a page of the history. With `says="alerts"`, it hears only the lines with `alert`, for
example if there are many conversations at work. It always hears why a page of the history did not load.

The `label` of an entry is its name for a screen reader, for example "Message of a program" for words that no person wrote. The
name of its menu has it too.

A line with `until` counts down to a moment: put `{time}` into its text, as in "Again in {time}". A screen reader does not hear
each second.

The words of each entry have their own direction, so an English message in an Arabic page is correct, and the other way round.

## Properties

[ConversationProps](../../../packages/chat/src/components/talk.tsx#ConversationProps)

[ConversationControl](../../../packages/chat/src/components/talk.tsx#ConversationControl)

[OlderHistory](../../../packages/chat/src/components/talk-history.ts#OlderHistory)

[EntryPlace](../../../packages/chat/src/components/talk-place.ts#EntryPlace)

[ConversationStepsProps](../../../packages/chat/src/components/talk-steps.tsx#ConversationStepsProps)

[UserEntry](../../../packages/chat/src/components/talk-entries.ts#UserEntry)

[AnswerEntry](../../../packages/chat/src/components/talk-entries.ts#AnswerEntry)

[TurnEntry](../../../packages/chat/src/components/talk-entries.ts#TurnEntry)

[StepEntry](../../../packages/chat/src/components/talk-entries.ts#StepEntry)

[AskedEntry](../../../packages/chat/src/components/talk-entries.ts#AskedEntry)

[LineEntry](../../../packages/chat/src/components/talk-entries.ts#LineEntry)

[OwnEntry](../../../packages/chat/src/components/talk-entries.ts#OwnEntry)

[EntryFile](../../../packages/chat/src/components/talk-entries.ts#EntryFile)
