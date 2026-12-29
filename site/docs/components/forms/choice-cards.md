---
title: Choice cards
description: Choices that need a short explanation each.
order: 209
---

[Three plans](../../../examples/choice-cards/basic.tsx)

Use cards when a label is not sufficient to make the choice. For short labels, use a
[Radio group](radio-group.md) or a [Checkbox](checkbox.md).

## Select more than one

Set `multiple`. The value is then an array.

[Services of a project](../../../examples/choice-cards/multiple.tsx)

## Show an icon

Set `icon` on an option. The icon is decoration, so the label must say what the card is.

[Cards with icons](../../../examples/choice-cards/icons.tsx)

## Name the group

Set `label` or `aria-label`. The label and the detail of a card are its name, so keep both short.

## Properties

The group also accepts the attributes of a `div`.

[ChoiceCardsProps](../../../../packages/ui/src/components/choice-cards.tsx#ChoiceCardsProps)

[CardOption](../../../../packages/ui/src/components/choice-cards.tsx#CardOption)
