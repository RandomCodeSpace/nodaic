---
title: Turn line
description: One line for a complete turn of the assistant, with its time and its changes.
order: 907
---

[A turn that is complete](../../examples/turn-line/basic.tsx)

Use it above or below an answer. It says how long the assistant worked and what it changed. A press opens the details,
for example a [Step list](step-list.md). They have no elements before that.

The line is quiet: the counts of lines are its only color. The arrow is last. It shows with the pointer or the focus, and
always on a touch screen.

With `pressLabel`, a screen reader hears what a press does after the facts, for example "28s. Show the details".

## Open the changes with one press

Set `onOpen` in `changes`. Then the number of files and the counts are a button of their own at the end of the line, before
the arrow.

[Two places to press](../../examples/turn-line/changes.tsx)

## Follow a turn that runs

Set `state="running"`, and say in `doing` what runs. Give the time as [Duration](../components/data/duration.md) with
`since`. When the turn ends, change the `state`. The line keeps its height and its focus.
While it runs, its words have a color, and the time and the other facts stay grey.

[Start and end a turn](../../examples/turn-line/live.tsx)

The line never goes to a second line. If there is no room, its last part is cut. A screen reader does not say the time
while it counts.

## Show the details at a different place

Set `detailPlace="elsewhere"`, `open` and `onOpenChange`, and leave out `detail`. Then a press can open a [Drawer](../components/overlays/drawer.md).

## Add buttons

`mainAction` is always there, for example "Undo". `actions` show when the pointer is on the line, when it rests on the answer or
the steps above the line in a [Conversation](conversation.md), or when one of them has the focus. A touch screen always shows
them. The answer and the line can be in different boxes.

## Say a state

`waiting` is a turn that needs the user, for example for a permission. For a state of your own, set `stateLabel` and its
`tone`, for example "Interrupted" with `warning`.

## Properties

`TurnLine` also accepts the attributes of a `div`.

[TurnLineProps](../../../packages/chat/src/components/turn-line.tsx#TurnLineProps)

[TurnChanges](../../../packages/chat/src/components/turn-line.tsx#TurnChanges)
