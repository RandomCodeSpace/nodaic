---
title: Count
description: A number or a dot on an icon or a button.
order: 507
---

[New messages on a button](../../../examples/count/basic.tsx)

Use it to show that something new waits. For a state in words, use a [Tag](tag.md).

## Limit the number

A number above `max` shows as that number and a plus sign. At 0, nothing shows.

[Large numbers](../../../examples/count/max.tsx)

## Show only a dot

Set `dot` when the number is not important.

[A dot without a number](../../../examples/count/dot.tsx)

## Say what the number means

`label` is necessary. A screen reader says it in place of the number, so put the number in the label. If
the name of a button says the number already, set `label={false}`: `<Count count={7} label={false}>` around an icon button with
the label "Inbox, 7".

## Properties

The count also accepts the attributes of a `span`.

[CountProps](../../../../packages/ui/src/components/count.tsx#CountProps)
