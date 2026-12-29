---
title: Tags input
description: Takes a list of free words.
order: 213
---

[The topics of a project](../../../examples/tags-input/basic.tsx)

Use it when the user writes the words. For a choice from a fixed list, use
[Choice cards](choice-cards.md) or [Checkboxes](checkbox.md).

## Limit the list

Set `maxTags`. More words are not added.

[At most three reviewers](../../../examples/tags-input/limit.tsx)

## Read the list

Set `value` and `onValueChange`.

[Addresses that get the report](../../../examples/tags-input/controlled.tsx)

## Name the input

Put it in a [Field](field.md) and say in the hint that Enter or a comma adds a word. Backspace in the empty
input removes the last word.

## Properties

The input also accepts the attributes of an `input`.

[TagsInputProps](../../../../packages/ui/src/components/tags-input.tsx#TagsInputProps)
