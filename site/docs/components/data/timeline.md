---
title: Timeline
description: Events in their order, on a line.
order: 504
---

[The history of a deployment](../../../examples/timeline/basic.tsx)

Use it for events that happened, with their time. For the steps of a task that the user follows, use
[Steps](../navigation/steps.md).

## Show the state of an event

Set `tone`. Say the state in the title or the text too.

[Events with a state](../../../examples/timeline/tones.tsx)

## Write the time

Use a `time` element with `dateTime`, so that a program can read the date.

## Properties

`Timeline` accepts the attributes of an `ol`. `TimelineItem` also accepts the attributes of a `li`.

[TimelineItemProps](../../../../packages/ui/src/components/timeline.tsx#TimelineItemProps)
