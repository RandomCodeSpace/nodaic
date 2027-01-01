---
title: Notice
description: One line about the conversation, without a box.
order: 908
---

[Two notices](../../examples/notice/basic.tsx)

Use it between the messages or in an answer, for something that happened and that is not a part of the text. It starts
where the answer starts. Without an `icon`, the words are at the edge of the text. For a message that needs more attention, use a [Note](../components/feedback/note.md).

In a narrow place, the `actions` go below the words. A `tiny` button has an area of 44 px for a finger.

## Show more

Set `detail`, and a press on the line opens it. The detail has no elements before that.

## Give it a meaning

Set `tone`. Say the meaning in the words too, because the color is never the only sign. Add `role="alert"` if a screen
reader must say it at once.

## Properties

`Notice` also accepts the attributes of a `div`.

[NoticeProps](../../../packages/chat/src/components/notice.tsx#NoticeProps)
