---
title: Turn line
description: One line for a complete turn of the assistant, with its time and its changes.
order: 907
---

[A turn that is complete](../../examples/turn-line/basic.tsx)

Use it above or below an answer. It says how long the assistant worked and what it changed. A press opens the details,
for example a [Step list](step-list.md). They have no elements before that.

## Follow a turn that runs

Set `state="running"`, and say in `doing` what runs. Give the time as [Duration](../components/data/duration.md) with
`since`. When the turn ends, change the `state`. The line keeps its height and its focus.

[Start and end a turn](../../examples/turn-line/live.tsx)

The line never goes to a second line. If there is no room, its last part is cut. A screen reader does not say the time
while it counts.

## Show the details at a different place

Leave out `detail`, and set `open` and `onOpenChange`. Then a press can open a [Drawer](../components/overlays/drawer.md).

## Add buttons

Give them as `actions`. They stand beside the button of the line, and not in it.

## Properties

`TurnLine` also accepts the attributes of a `div`.

[TurnLineProps](../../../packages/chat/src/components/turn-line.tsx#TurnLineProps)

[TurnChanges](../../../packages/chat/src/components/turn-line.tsx#TurnChanges)
