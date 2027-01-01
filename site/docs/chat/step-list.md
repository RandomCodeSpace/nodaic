---
title: Step list
description: Each step of an agent in one line that opens, for a few steps or for hundreds.
order: 906
---

[The work on a report](../../examples/step-list/basic.tsx)

Use it for a log of the work: each step has its kind, its words, a file, a result and a time. For a few steps as stops
on a path, use [Thoughts](thoughts.md).

## Say who, and what came out

`subject` is a name before the title, for example of a person or of an agent. `result` is directly after the title. A long
result is cut first, so the title stays. In a list with a `scale`, a result with the tone `danger` is cut last, because it says why
the step failed. With `strongResult`, the result has the color of the title, for example the answer to
a question. For a number of lines, use [Diff count](../components/data/code-files.md#show-only-the-numbers).

## Join the steps with a line

Set `joined`, and a thin line goes from mark to mark. A `StepPause` breaks it.

[Three people, one after the other](../../examples/step-list/joined.tsx)

## Show the time of day

Set `clocks` on the list and `clock` on each step. The column is wide enough for "10:26 AM" when a step has such a text. If
the clock is a component that writes the time, set `clocks="long"`.

## Show when each step was at work

Set `scale` to the length of the complete work, in milliseconds. Give each step `at`, its time from the start of the work, and
`took`. Each row then has one bar, so a person sees what took long and what ran at the same time. `head` is a line above
the rows, with the ends of the scale above the bars. Give the number of the steps in `text` and the failures in `failed`.

[Steps with their time](../../examples/step-list/scale.tsx)

The state gives the bar its color. Set `barTone` for a different one, for example `success` for a step that changed files.
Without `took`, a step that runs or waits goes to the end of the scale.

The list has no clock. While the work runs, give it a new `length`, for example each second. Keep the elements of the steps
with `useMemo`, and then only the bars move: no step draws again. A list below 44rem, for example on a phone, has no bars.

The column of the time has room for one unit, so use `short` for a [Duration](../components/data/duration.md) in it. To show the
list above the message field while the work runs, see [Composer](composer.md#open-the-steps-above-the-field).

## Show the state

Set `state`: `waiting`, `running`, `done`, `failed` or `lost`. A `lost` step ended without a result. A screen reader
says the state as a word, but not two times: "Running the tests" has it already. A line keeps its height when its state changes. While a step runs, give its time as
[Duration](../components/data/duration.md) with `since`.

[Steps that run](../../examples/step-list/live.tsx)

## Show more about a step

Set `detail`, and a press opens the step. The step makes the elements only when it is open. With a function, your
application also does its work only then.

Set `open` and `onOpenChange` to control it. `below` is content that also shows when the step is closed, for example a
picture.

## Use it with the keyboard

The list is one stop of the Tab key. The up and down arrow keys, Home and End go from step to step, also into an open group. A
link in `control`, the `actions` and what is in an open step keep their own stops.

## Put steps in a group

Set `steps`. The steps show below the group, with a space at the start.

[Three files in one step](../../examples/step-list/group.tsx)

## Leave out what is old

Put `EarlierSteps` at the start. After the press, add the steps and take the row away. The focus goes to the first step.
`StepPause` says that nothing happened for a long time.

## Add a control

A button cannot have a button in it. So give a link or a button in the title as `control`, and a menu as `actions`. They
stand beside the button of the step. With a pointer, the actions show when it is on the line.

[A link in the title, and a menu](../../examples/step-list/controls.tsx)

## Show one step in an answer

A step that is not in a list is a line of its own, for example a thought of the assistant, or a question that has its
answer. Set `stateLabel` if "Done" is not the correct word.

[A thought and a question](../../examples/step-list/alone.tsx)

## Keep a long list fast

A closed step has about 10 elements, and no timer. A scale adds one. Put a step in a component with `memo` if the list changes often, so
that React does work only for the step that changed.

## Properties

`StepList` accepts the attributes of a `ul`. The others accept those of their element.

[StepListProps](../../../packages/chat/src/components/step.tsx#StepListProps)

[StepProps](../../../packages/chat/src/components/step.tsx#StepProps)

[EarlierStepsProps](../../../packages/chat/src/components/step.tsx#EarlierStepsProps)
