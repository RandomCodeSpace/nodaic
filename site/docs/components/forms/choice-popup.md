---
title: Choice popup
description: A list beside a text field that completes what the user types.
order: 219
---

[Name a file in a message](../../../examples/choice-popup/basic.tsx)

Use it for a text that the user writes freely. If the field can only have a value of the list, use a
[Combobox](combobox.md).

The focus stays in the field. Give the popup a ref to the field. It then sets the attributes for a screen reader, and
gets each key before the application. The ref can also be of a part with the field in it, for example an `InputGroup`.
Then the popup is beside this part.

## Open and close it

The application decides with `open`. `onClose` says that the user pressed Escape or left the field. Keep the popup closed
until the word changes.

`onTake` gives the value of the row. Change the text, and close the popup.

| Key | What it does |
| --- | --- |
| Up, Down | Move the highlight, also from the last row to the first one |
| Enter, Tab | Take the highlighted row |
| Escape | Closes the list |

Without rows, Enter and Tab are for the application. Shift+Enter is always for the application. A change of the text
highlights the first row again.

## Load the rows

Set `loading`. The first time, the list already has its full height, so it does not grow. Later, the old rows stay until
the new ones come. Set `error` if it fails.

[Branches from a server](../../../examples/choice-popup/load.tsx)

## Show a long detail

With `size="large"`, the popup is up to 576 px wide. Use it if many rows have a long `detail`, for example the commands of
an application.

## Say why a row is off

A row with `disabled` needs a `reason`. The user can go to the row, and the line below the list shows the reason.

## Properties

[ChoicePopupProps](../../../../packages/ui/src/components/choice-popup.tsx#ChoicePopupProps)

[Choice](../../../../packages/ui/src/components/choices.tsx#Choice)

[ChoiceHint](../../../../packages/ui/src/components/choices.tsx#ChoiceHint)
