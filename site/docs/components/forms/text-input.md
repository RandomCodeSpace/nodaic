---
title: Text input
description: Takes text of one line or of more lines, also for searches and passwords.
order: 201
---

[A text input and a text area](../../../examples/text-input/basic.tsx)

Use `TextInput` for one line and `TextArea` for more lines. For a number, use a
[Number input](number-input.md). For a short code, use a [Pin input](pin-input.md). For a list of words,
use a [Tags input](tags-input.md).

## Search a list

Use `SearchInput` for a search. It has an icon, and its `label` is its name.

[A search that filters projects](../../../examples/text-input/search.tsx)

If the search is only in a part of all things, give a `SearchFilter` as `filter`. It is a small button before the
words, and a press removes it. To remove it with `Backspace` in the empty field, use `onKeyDown`. A long name is cut, so that the words
have room. A [Dialog](../overlays/dialog.md) with a search has an example.

## Ask for a password

Use `PasswordInput`. The user can show the text. For a new password, set `autoComplete="new-password"`.

[A password](../../../examples/text-input/password.tsx)

## Add a unit or a button

Put the input in an `InputGroup` and set `start` or `end`. The label must also name the unit.

[An address and a price](../../../examples/text-input/group.tsx)

## Label each input

Put `TextInput`, `TextArea` and `PasswordInput` in a [Field](field.md). `SearchInput` needs its `label`.
Set `type` and `autoComplete`, so that a phone shows the correct keyboard and a browser can fill the value.

## Write code

`code` gives a path, a command or a prefix the font for code. The browser then does not correct the spelling and does not
make the first letter large. `TextArea` has it too.

## Properties

`TextArea` accepts the attributes of a `textarea`. It has four `rows` if you set no number. All other
inputs also accept the attributes of an `input`.

[TextInputProps](../../../../packages/ui/src/components/input.tsx#TextInputProps)

[SearchInputProps](../../../../packages/ui/src/components/input.tsx#SearchInputProps)

[SearchFilterProps](../../../../packages/ui/src/components/search-filter.tsx#SearchFilterProps)

[InputGroupProps](../../../../packages/ui/src/components/input-group.tsx#InputGroupProps)
