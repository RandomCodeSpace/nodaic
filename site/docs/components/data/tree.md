---
title: Tree
description: Items in folders that the user can open, for example the files of a project.
order: 503
---

[The files of a project](../../../examples/tree/basic.tsx)

Use a tree for items in levels. For one level, use a [List](list.md).

## Load a folder when it opens

Give `children` a function that returns a promise.

[A folder that loads](../../../examples/tree/load.tsx)

## Select more than one item

Set `multiple`. Keep the selection with `value` and `onValueChange`. Only the values of your
`options` compile.

[Files to restore](../../../examples/tree/multiple.tsx)

## Name the tree

`label` is necessary. The tree is one stop for the Tab key. The arrow keys move between the items and open
folders, and Enter selects.

## Properties

The tree also accepts the attributes of a `div`.

[TreeProps](../../../../packages/ui/src/components/tree.tsx#TreeProps)

[TreeItem](../../../../packages/ui/src/components/tree.tsx#TreeItem)
