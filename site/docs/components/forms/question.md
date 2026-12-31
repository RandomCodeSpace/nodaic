---
title: Question
description: Asks before a loss, in the place of the button that was pressed.
order: 221
---

[Remove a project](../../../examples/question/basic.tsx)

Use it for something that a person cannot take back. If they can, do it at once and show "Undo": see
[List](../data/list.md#keep-the-place-of-a-row-that-is-gone). For a question about the complete page, use a
[Confirm dialog](../overlays/confirm-dialog.md).

The children are the words and the button that asks. While `open` is set, the question stands in their place. The safe button has
the place of the first button, is at least as wide, and gets the focus. Afterwards the focus goes back.

Write a `title` that has not more lines than the words. A longer one moves the buttons down, and then the title is below the pointer.
A second press does nothing in both cases.

Say in `title` what goes away. Name the action on its button, for example "Remove project", and not "Yes".

## Ask in a row

A [Setting](setting.md#ask-before-a-loss) and a [ListItem](../data/list.md#ask-before-a-loss) have a `question` of their own. The row
keeps its name, and the question opens below it.

## Properties

[QuestionProps](../../../../packages/ui/src/components/question.tsx#QuestionProps)

[RowQuestion](../../../../packages/ui/src/components/question.tsx#RowQuestion)
