---
title: Open and close
description: Know why a part opens or closes, refuse it, and control the focus.
order: 757
---

[A note that needs an answer](../../../examples/open-and-close/refuse.tsx)

This page is about all parts that open above the page: [Menu](menu.md), [Context menu](context-menu.md),
[Shared menu](shared-menu.md),
[Dialog](dialog.md), [Confirm dialog](confirm-dialog.md), [Drawer](drawer.md), [Popover](popover.md),
[Combobox](../forms/combobox.md), [Hover card](../navigation/hover-card.md),
[Command palette](../navigation/command-palette.md), [Lightbox](../data/lightbox.md) and
[Tour](../navigation/tour.md).

## Know the reason

`onOpenChange` gets two values: the new state, and an object with a `reason`.

| Reason | What happened |
| --- | --- |
| `press` | The user pressed the button, the area or the field that opens the part, or its keys |
| `hover` | The mouse came to the link, or left it |
| `focus` | The focus came to the link, or left the part |
| `type` | The user typed in the field |
| `item` | The user chose an item, an option or a command |
| `outside` | The user pressed a place outside |
| `escape` | The user pressed `Escape` |
| `close-button` | The user pressed a button that closes or cancels |
| `done` | The action of a confirm dialog ended well, or a tour came to its end |
| `other` | Something else |

## Refuse the change

Call `cancel()` in `onOpenChange`. Then the part stays as it is. Do not wait before the call: after the function
ends, `cancel()` has no effect. Always leave the user one way to close the part.

## Wait for the end

`onClosed` runs one time after each closing. The animation is at its end, and the focus is back. It also runs if there
is no animation. Use it to remove content, to clear a form or to move the focus. It does not run if you remove the
complete part while it is open.

```tsx
<Drawer open={open} onOpenChange={setOpen} onClosed={() => setRun(null)} title="Run">
  {run ? <RunDetails run={run} /> : null}
</Drawer>
```

Here, the details stay in view until the drawer is out of view.

## Move the focus

The normal focus is safe: it starts at the first control, and goes back to the button that opened the part. Set
`initialFocus` to the ref of a different control. Set `finalFocus` if the user goes on at a different place.
With `false`, the focus does not move. Then your code must move it.

[A dialog that starts at its second field](../../../examples/open-and-close/focus.tsx)

A menu, a context menu, a command palette, a lightbox and a tour have only `finalFocus`. A combobox and a hover card
have none of the two, because the focus stays in the field or on the link.

## Close it from your code

Keep `open` in your application, with `onOpenChange`. Then each part of your code can close it. A change that comes
from your code does not call `onOpenChange`.

A usual example is a phone. There, the Back button must close the open part before it leaves the page. The function
`useBack` does this with the history of the browser. Its result fits each part on this page.

[Parts that the Back button closes](../../../examples/open-and-close/back.tsx)

A [Select](../forms/select.md) does not need this. Its list belongs to the browser, and the Back button of a phone
closes it.

## Properties

The second value of `onOpenChange`:

[OpenDetails](../../../../packages/ui/src/components/popup.ts#OpenDetails)
