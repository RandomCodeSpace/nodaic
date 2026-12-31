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

More than 100 files get a button for the others. `most` changes this number.

## Properties

`ChangedFiles` also accepts the attributes of a `ul`.

[ChangedFilesProps](../../../../packages/ui/src/components/changed-files.tsx#ChangedFilesProps)

[ChangedFile](../../../../packages/ui/src/components/changed-files.tsx#ChangedFile)
