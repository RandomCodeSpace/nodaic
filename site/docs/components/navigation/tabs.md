---
title: Tabs
description: A few views of one object, one at a time.
order: 707
---

[Parts of a run](../../../examples/tabs/basic.tsx)

Use it for views of the same object. Each view must make sense alone. For a choice that changes a value, use
[Segmented](../forms/segmented.md). For different pages, use [Nav](nav.md).

## Show a state

`mark` stands before the label, and `end` at the end of the row. A long label is cut, and a tooltip has the complete text.

[Three questions](../../../examples/tabs/questions.tsx)

## Keep the tabs in view

With `fill`, the tabs stay and the view scrolls. Give the parent a height or a largest height, and make it a column, for
example a `Stack`. The tabs are then one line that moves to the side, and the chosen tab always comes into view. Without
`fill`, you get this line with `overflow="scroll"`.

## Use the keyboard

The arrow keys move between the tabs and show the view. `Tab` goes into the view.

## Properties

The tabs also accept the attributes of a `div`.

[TabsProps](../../../../packages/ui/src/components/tabs.tsx#TabsProps)

[TabOption](../../../../packages/ui/src/components/tabs.tsx#TabOption)
