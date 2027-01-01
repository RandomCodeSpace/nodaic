---
title: Pane
description: A column beside the content that is always there, with the ground of a sidebar.
order: 314
---

[Tasks beside the content](../../../examples/pane/basic.tsx)

Use it for facts about the page that stay in view, for example its tasks and its files. It has no head, no button and no width
of its own: your layout gives its place and its width. If its content is too long, it scrolls alone. It has no space inside, so
put your content in an element with a `padding`.

For a column that a person opens, closes or makes larger, use the `panel` of a [Workspace](workspace.md). To hide the column
while that panel is open, set `hidden`.

`side="start"` puts the line at its other side, for a column before the content.

## Open a page in the column

[A page with its tasks](../../../examples/pane/page.tsx)

A `PanePage` takes the place of the content, for example for one long list. Its head stays at the top, with a button that goes
back, the title, and your `tools`. The content scrolls below it, and a list such as [Rows](../data/rows.md) fills it. So a
person needs no window, and what is beside the column does not move. It works in the `panel` of a
[Workspace](workspace.md) too, with `header: false`.

`above` is a small line above the title, for example the name of what the page belongs to when it fills the window of a phone. The
head is 56 px high then, and 44 px without it.

Escape goes back too, also if the control with the focus went away. A menu, a dialog or a field with a text in the page has the
key first, and a panel around the page gets the next one.

When the page opens, the focus goes to the button "Back". When it closes, the focus goes back to the control that opened it. If
the page takes the place of this control, give its ref as the `opener`.

`CountFilter`, `Rows`, `TaskList` and `ChangedFiles` stand directly in the page: they have the same edges there, without a box
around them. For parts with a title, use a [Group](group.md) with `size="pane"`. Other content needs its own space.

The column needs a height, or the page is as high as its content.

## Add a foot

`PaneFoot` is the last line of a column, 48 px high. It stays while the content above it scrolls. `start` is at its start, `note`
are quiet words that give way first, and its content stands at the end. The column needs `display: flex` in a column, and the
panel of a [Workspace](workspace.md) has it.

With `fills`, `start` takes all free room, for example a [message field](../../chat/composer.md) in one line. The foot is 60 px high
then, and it grows with the field. In a narrow foot, the `note` gives way before the field has less than 31rem.

[A foot with a message field](../../../examples/pane-foot/message.tsx)

## Ask before an action

[A question above its button](../../../examples/pane-foot/question.tsx)

A `PaneQuestion` in the foot opens above it, as wide as the column. It lies over the content, so nothing moves, and a person can
still read and scroll what is behind it. The focus starts at the safe answer. Escape, this answer and a second press on the
button close the question, and the focus goes back to the button. If `onConfirm` returns a promise, the question waits for it.

For a question that stops all other work, use a [Confirm dialog](../overlays/confirm-dialog.md).

## Properties

`Pane` also accepts the attributes of an `aside`.

[PaneProps](../../../../packages/ui/src/components/pane.tsx#PaneProps)

`PanePage` accepts the attributes of a `section`.

[PanePageProps](../../../../packages/ui/src/components/pane-page.tsx#PanePageProps)

`PaneFoot` and `PaneQuestion` accept the attributes of a `div`.

[PaneFootProps](../../../../packages/ui/src/components/pane-foot.tsx#PaneFootProps)

[PaneQuestionProps](../../../../packages/ui/src/components/pane-foot.tsx#PaneQuestionProps)
