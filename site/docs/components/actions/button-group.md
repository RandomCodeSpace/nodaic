---
title: Button group
description: Puts buttons that belong together into one block.
order: 101
---

[Three buttons for one run](../../../examples/button-group/basic.tsx)

Use a button group when the buttons change the same thing. For buttons that only stand in one line, use
[Actions](../layout/group.md). For many commands on one object, use a [Toolbar](toolbar.md).

## Attach a small button

Put an icon button at the end for a related action. Each button keeps its own name.

[A button with a second action](../../../examples/button-group/split.tsx)

## Attach a menu

For one main action with other ways to do it, put a [Menu](../overlays/menu.md) at the end.

[A button with more ways](../../../examples/button-group/menu.tsx)

## Name the group

Give the group a `label`. A screen reader says it before the name of the first button. Each button is a
separate stop for the Tab key.

## Properties

The group also accepts the attributes of a `div`.

[ButtonGroupProps](../../../../packages/ui/src/components/button-group.tsx#ButtonGroupProps)
