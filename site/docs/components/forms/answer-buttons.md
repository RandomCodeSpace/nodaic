---
title: Answer buttons
description: The answers to one question. A press answers at once.
order: 224
---

[A question with a recommended answer](../../../examples/answer-buttons/basic.tsx)

Use it if one press is the complete answer. Nothing is chosen before, and no arrow key sends an answer. If a person must look at
the choice again before they send it, use a [Radio group](radio-group.md) and a button. Before a loss in a row or a page, use a
[Question](question.md).

Give the question as the name of the group, with `aria-labelledby` or `aria-label`.

## Explain an answer

`detail` are quiet words after the label. If an answer destroys something, say it in `warning` with one or two words. These words
and the label get the color of a warning.

[Answers with a detail](../../../examples/answer-buttons/detail.tsx)

Short answers stand in a line. With a `detail`, or with more than 36 letters in a label, all stand below each other. If the
labels are elements, say with `letters` how many letters the longest one has.

## Wait for the answer

Set `busy` to the value of the answer that is on its way. Its button shows that it works and keeps the focus. The others are off.

## Recommend an answer

`recommended` puts a mark on the upper edge of the button. Give it to one answer only. `Recommended` is the same mark for a
different place, for example in the label of a [Radio group](radio-group.md#use-columns). The mark chooses nothing. Its
children are other words than "Recommended".

## Properties

The group also accepts the attributes of a `div`.

[AnswerButtonsProps](../../../../packages/ui/src/components/answer-buttons.tsx#AnswerButtonsProps)

[AnswerOption](../../../../packages/ui/src/components/answer-buttons.tsx#AnswerOption)

[RecommendedProps](../../../../packages/ui/src/components/recommended.tsx#RecommendedProps)
