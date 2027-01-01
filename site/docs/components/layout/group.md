---
title: Group
description: A titled part of a navigation or a panel, and a line of buttons.
order: 306
---

[The details of a release](../../../examples/group/basic.tsx)

Use a group to give a part of a rail or of a panel a title. For form controls, use a
[Fieldset](../forms/fieldset.md). Put buttons that belong together in `Actions`.

## Show a state beside the title

Set `aside`, for example to a [Tag](../data/tag.md).

[A group with a state](../../../examples/group/aside.tsx)

## Divide a page of a column

In a [PanePage](pane.md), `size="pane"` makes a part of the page: a line above it, the title, and the space at the sides. A `detail` stands after
the title, and a button in `aside` beside it. Words in `aside` stand at the end, and get a second line if there is no room.

[A page about a run](../../../examples/group/pane.tsx)

## Put buttons in a line

`Actions` puts buttons in a row that breaks on a narrow screen. At the end of the `panel` of a
[Shell](shell.md), the row stays at the bottom.

[Buttons of a dialog](../../../examples/group/actions.tsx)

## Title the group

`title` is a level 2 heading and the name of the group.

## Properties

`Group` also accepts the attributes of a `div`. `Actions` accepts only those.

[GroupProps](../../../../packages/ui/src/components/group.tsx#GroupProps)
