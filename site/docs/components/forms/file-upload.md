---
title: File upload
description: Selects files with a button or with a drop.
order: 214
---

[One file for an invoice](../../../examples/file-upload/basic.tsx)

Use it when the user gives a file to the application. It is the file input of the browser, so a form sends
the files.

## Limit the files

Set `accept`, `maxSize` and `maxFiles`. The component says why it did not take a file. Say the limits in the
text too, and check them again on the server.

[Pictures up to 2 megabytes](../../../examples/file-upload/limits.tsx)

## Show the progress

Set `value` and `onValueChange`, and give each file a state with `fileState`.

[Files that are sent](../../../examples/file-upload/progress.tsx)

## Name the input

Put it in a [Field](field.md). The children are the text in the drop area.

## Properties

The input also accepts the attributes of an `input`.

[FileUploadProps](../../../../packages/ui/src/components/file-upload.tsx#FileUploadProps)

[FileState](../../../../packages/ui/src/components/file-upload.tsx#FileState)
