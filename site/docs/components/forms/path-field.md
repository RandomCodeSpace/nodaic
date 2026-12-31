---
title: Path field
description: A path that a person can press, write and paste in one field.
order: 223
---

[Choose a folder](../../../examples/path-field/basic.tsx)

Each part of the path is a button that goes to its folder. The last part is the chosen one. Parts that have no room are in a menu
at the start.

## Read what a person writes

Letters are a name in the chosen folder. `onTextChange` gives each change, so you can filter the folders below the field. A text
that starts with `/`, `~` or a drive takes the place of the path. It counts only after Enter or a press on "Open".

`onValueChange` gets the new path. The field does not know if a folder exists. If you refuse a path, keep the old `value` and say why
with the `error` of a [Field](field.md) around it. The words stay in the field, so a person can correct them. In a name, `..` is the
folder above.

## Use the keyboard

The parts are one stop for the Tab key, and the arrow keys go between them. In the empty field, a press
on Backspace goes to the folder above. If the key stays down, it takes away the words only.

## Properties

[PathFieldProps](../../../../packages/ui/src/components/path-field.tsx#PathFieldProps)
