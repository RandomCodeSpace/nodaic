---
title: Note
description: A message in the page, near the thing that it is about.
order: 600
---

[A warning before a change](../../../examples/note/basic.tsx)

Use it for information that the user needs at this place. For a message about the complete page, use a
[Banner](banner.md). For the faults of a form, use [Form errors](../forms/form-errors.md).

## Choose a tone

[All tones](../../../examples/note/tones.tsx)

## Add an icon

Set `icon`. It stands at the title.

[A note with an icon](../../../examples/note/icon.tsx)

## Use one line with a button

Set `action` to a small `Button`. The note is then one line of 36 px, for example above the field for a message. On a phone, the
button is below the text.

[A warning and a failure with a button](../../../examples/note/line.tsx)

For a fault in the place of a content, use `form="area"`: the title then has its own line. Say what happened, what still works,
and on the button what helps.
An `area` also works with only a text, for example in the place of a list that has nothing yet.

[A host that does not answer](../../../examples/note/action.tsx)

## Let the user take it away

With `onOpenChange` or `defaultOpen`, the note has a close button. To keep it closed, set `open` too, and save the value. After
the closing, the focus goes to the nearest control.

[News that the user can close](../../../examples/note/close.tsx)

## Say news at once

Add `role="alert"` when the note appears after the page loaded and the user must know it now.

[A note that appears](../../../examples/note/alert.tsx)

## Do not rely on the color

Write the kind of message in the title or in the text, for example "Warning".

## Properties

The note also accepts the attributes of a `div`.

[NoteProps](../../../../packages/ui/src/components/note.tsx#NoteProps)
