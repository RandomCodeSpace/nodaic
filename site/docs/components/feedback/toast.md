---
title: Toast
description: A short message about something that happened.
order: 604
---

[Three messages](../../../examples/toast/basic.tsx)

Put one `Toaster` in the application. Then call `toast()` from any code. It returns a function that closes
the message.

## Choose the time

A message closes after a few seconds. It waits while the pointer or the focus is on it. Set `timeout` to 0
for a fault that the user must read. For a state that stays, use a [Banner](banner.md).

## Offer one action

Set `action` for one button, for example "Undo". Offer the same action in the page too. `F6` moves the
focus to the messages.

## Properties

[ToastOptions](../../../../packages/ui/src/components/toast.tsx#ToastOptions)

The `Toaster` takes the attributes of a `div`.
