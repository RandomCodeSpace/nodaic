---
title: Toast
description: A short message about something that happened.
order: 604
---

[Three messages](../../../examples/toast/basic.tsx)

Put one `Toaster` in the application. Then call `toast()` from any code. It returns a function that closes
the message.

A message is one line if there is room for its title, its text and its button. Write short texts, so that it covers little
of the page. For a short result at one control, use [Say](say.md).

## Choose the time

A message closes after a few seconds. It waits while the pointer or the focus is on it. Set `timeout` to 0
for a fault that the user must read. For a state that stays, use a [Banner](banner.md).

If something lies over the messages, for example a list on a phone, set `paused` on the `Toaster` for this time. Then no
message closes before the user saw it. After it, each message has its full time again.

## Choose the place

The messages are in the lower corner. If a field or a button of the page is there, set `place="top"` on the `Toaster`. Then
they are in the middle of the upper edge.

To change the distance to the edge, give a `className` with a `margin-block`. The safe areas of a phone are added to it.

```tsx
<Toaster place="top" className="below-the-bar" />
```

```css
.below-the-bar {
  margin-block: 4rem;
}
```

## Offer one action

Set `action` for one button, for example "Undo". Offer the same action in the page too.

`F6` moves the focus to the messages and back, also from an open window. Escape closes the message that has the focus, and the next one gets it. A finger
moves a message out of the page, to the nearest edge.

## Properties

[ToastOptions](../../../../packages/ui/src/components/toast.tsx#ToastOptions)

The `Toaster` also takes the attributes of a `div`.

[ToasterProps](../../../../packages/ui/src/components/toast.tsx#ToasterProps)
