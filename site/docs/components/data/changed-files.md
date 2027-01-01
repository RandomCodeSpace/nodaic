---
title: Changed files
description: The files of a change, with their added and removed lines in columns.
order: 514
---

[Three files](../../../examples/changed-files/basic.tsx)

You give the path and the two numbers of each file. The name comes first, then its folder in quiet words. The numbers have
their own columns, and all bars start at the same place, so a person can compare the files.

The length of a bar follows the root of the number of lines. So a file with one new line stays visible beside a file with 2,000.
A file with more lines has the largest bar too.

`kind` puts a word at a file that is `new`, `deleted`, `renamed` or `binary`.

With `onOpen`, each file is a button, for example to show its [changes](code-files.md). The ground of a button reaches 6 px over its words. `current` is the file that is open now. Tab goes to
one file of the list, and the arrow keys go to the others.

`actions` gives what a person can do with a file, for example copy its path or take the change back. As in [Rows](rows.md), there is
one menu and one toolbar for the list: right click, long press, or the button in the row that has the pointer.

## Show many files

[Groups, folders and a filter](../../../examples/changed-files/groups.tsx)

In a place with a height, the list scrolls itself, and it draws only the files near the view. So 400 files cost as much as 40.
Without such a place, it is as high as its files, and all of them are in the page.

- `groups` in place of `files` puts a title over some files, for example "Not committed". A press on the title folds them. The
  same path can be in two groups, so `onOpen` and `actions` get the `id` of the group too, and `currentGroup` says which one is
  open.
- `folders` gives each folder one line, with its files together below it. The files then have no bars.
- `filterLabel` shows a field with this name above the files. It keeps the paths that have the typed letters, also in a group that is closed. The
  field stays while the files scroll.

`viewed` marks a file that the person looked at: it has a tick, and its name is quiet. `comments` is the number of comments in a
file. Its sign takes the place of the tick, and a screen reader hears both.

## Properties

`ChangedFiles` also accepts the attributes of a `div`.

[ChangedFilesProps](../../../../packages/ui/src/components/changed-files.tsx#ChangedFilesProps)

[ChangedGroup](../../../../packages/ui/src/components/changed-files-plan.ts#ChangedGroup)

[ChangedFile](../../../../packages/ui/src/components/changed-files-plan.ts#ChangedFile)
