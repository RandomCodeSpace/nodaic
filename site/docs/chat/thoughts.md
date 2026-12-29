---
title: Thoughts
description: The steps of an agent, as stops on a path.
order: 905
---

[The steps of one answer](../../examples/thoughts/basic.tsx)

Use it to show what an agent does while the user waits, and what it did after. For many steps, or for steps with files and results, use a [Step list](step-list.md). For the steps of a task of the
user, use [Steps](../components/navigation/steps.md).

## Show more about a step

Set `detail`. The step then opens and closes. Set `open` to open it at the start.

[A step with a command](../../examples/thoughts/detail.tsx)

## Follow the work

Change the `state` of the steps while the agent works.

[Steps that run](../../examples/thoughts/live.tsx)

## Say what failed

Give a step the state `failed`, and say in the title or the detail what to do.

[A step that failed](../../examples/thoughts/failed.tsx)

## Name the list

The name of the list is "Steps". Set `label` if a different name is clearer. A screen reader says the state
of each step.

## Properties

The list also accepts the attributes of an `ol`.

[ThoughtsProps](../../../packages/chat/src/components/thoughts.tsx#ThoughtsProps)

[Thought](../../../packages/chat/src/components/thoughts.tsx#Thought)
