---
title: Task list
description: The tasks of a person or a program, with what is done as one line.
order: 503
---

[Tasks of an agent](../../../examples/task-list/basic.tsx)

You give the tasks in the order of the work. The list shows what is done as one line, then what runs now, and then the rest in
your order. A press on the first line shows the tasks that are done.

For steps that a person goes through, use [Steps](../navigation/steps.md). For a list with your own content in each row, use a
[List](list.md).

With `order="given"`, each task keeps its place, also one that is done, and there is no line that folds. Use it for a short list
that a person knows in this order, for example the tasks of one message.

[The tasks of one message](../../../examples/task-list/given.tsx)

## Say the state

| `state` | Meaning |
| --- | --- |
| `done` | It is complete |
| `running` | Somebody works on it now. Two tasks can run at the same time |
| `failed` | It did not work. Say in `detail` why |
| `waiting` | It cannot start now. Say in `detail` what it waits for |
| `open` | It did not start |

No mark moves, so a list costs nothing while the work goes on. A screen reader says the state of each task.

`detail` is one quiet line below the title. `end` stands at the end of the line, for example the time when a task was done.

## Open a task

Tab goes to one row of the list, and the arrow keys go to the others. More than 100 tasks get a button for the others. `most`
changes this number.

With `onOpen`, each task is a button that opens its details, for example in a [Popover](../overlays/popover.md). The second value
is the row, so you can give it to the popover as its `anchor`. Say with `opens` that a press opens a `dialog` or a `menu`: a
screen reader tells it before the press.

## Open a task in its place

[A task that waits](../../../examples/task-list/open.tsx)

With `contentOf`, a press makes the task a light card with your content, for example what it waits for. It works as
[in Rows](rows.md#open-a-row-in-its-place): one task at a time or `multiple`, and Escape closes it. A task that is done and
open shows also while the others are one line.

## Show how far it is

Put a [SegmentMeter](meters.md#show-the-state-of-each-item) and the words "3 of 8" beside the title of the list. The same
bar can be in a row of a list, or in the `live` line of a [Composer](../../chat/composer.md#show-what-works-now).

## Properties

`TaskList` also accepts the attributes of a `ul`.

[TaskListProps](../../../../packages/ui/src/components/task-list.tsx#TaskListProps)

[TaskItem](../../../../packages/ui/src/components/task-list.tsx#TaskItem)
