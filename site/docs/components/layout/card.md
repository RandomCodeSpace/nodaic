---
title: Card
description: A box for one object, with a title.
order: 308
---

[Two services](../../../examples/card/basic.tsx)

Use it when each object needs its own box. For many objects with the same fields, use a
[Table](../data/table.md) or a [List](../data/list.md). To choose one object in a form, use
[Choice cards](../forms/choice-cards.md).

## Put it in a window or in a card

In a dialog, a drawer, a popover or a different card, a card is quiet by itself: it has a ground of its own and no edge.
You set nothing for this.

## Ask for something

With `group`, a screen reader says the title together with the buttons. `mark` stands before the title, and `tone` gives
it a color. The card itself stays quiet.

[A question with two answers](../../../examples/card/mark.tsx)

## Open something with the complete card

With `href`, the title is a link, and with `onClick`, it is a button. The complete card presses it. A button in the card
still works alone, and a screen reader hears a short name.

[Projects with a small action](../../../examples/card/press.tsx)

For a list or a picture that goes to the edge, set `padding="none"`.

## Properties

The card also accepts the attributes of a `div`.

[CardProps](../../../../packages/ui/src/components/card.tsx#CardProps)
