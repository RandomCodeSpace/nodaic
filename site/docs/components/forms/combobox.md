---
title: Combobox
description: A text field that finds one value in a long list.
order: 218
---

[A branch](../../../examples/combobox/basic.tsx)

Use it when the list is long. For a short list, use a [Select](select.md). Put it in a
[Field](field.md). With `name`, a form sends the value of the chosen option.

## Search on a server

Set `onSearch` to get the text that the user types. Then give the options that fit, and set `loading`
while you look for them. The chosen option keeps its label if it is not in the new options.

[A search for a person](../../../examples/combobox/search.tsx)

## Know when the list opens

`onOpenChange` says when and why the list opens, for example to load the options. See
[Open and close](../overlays/open-and-close.md).

## Start of the page

The server sends a plain text field with the label of the value. The list works after the page starts.

## Properties

The combobox also accepts the attributes of an `input`.

[ComboboxProps](../../../../packages/ui/src/components/combobox.tsx#ComboboxProps)

[ComboboxOption](../../../../packages/ui/src/components/combobox.tsx#ComboboxOption)
