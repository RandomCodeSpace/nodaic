---
title: Tag
description: A state in one or two words.
order: 508
---

[States of invoices](../../../examples/tag/basic.tsx)

Use it for a state or a category. For only a mark beside a name, use a [Dot](dot.md). For a number on a
button, use a [Count](count.md).

## Choose a tone

The tone is a meaning, not a color. Each look selects its own color.

| Tone | Meaning |
| --- | --- |
| `neutral` | Nothing special |
| `info` | It runs, or it is good to know |
| `success` | It is done and correct |
| `warning` | It can go wrong |
| `attention` | It waits for a person |
| `danger` | It failed, or it causes a loss |

[All tones](../../../examples/tag/tones.tsx)

## Use it in a list

Without a `tone`, a tag is quieter than the name beside it. Use it for a normal state. If each row of a list has a state with a color,
a fill is too loud. `variant="plain"` has only the color of the word. Put an icon before
it.

## Say the state in words

The text is the state. A tag with only a color has no meaning for a person who cannot see the color.

## Properties

The tag also accepts the attributes of a `span`.

[TagProps](../../../../packages/ui/src/components/tag.tsx#TagProps)
