---
title: Open and close
description: Know why a part opens or closes, refuse it, and control the focus.
order: 757
---

This page is about all parts that open above the page: [Menu](menu.md), [Context menu](context-menu.md),
[Shared menu](shared-menu.md),
[Dialog](dialog.md), [Confirm dialog](confirm-dialog.md), [Drawer](drawer.md), [Reader](reader.md),
[Search dialog](search-dialog.md), [Popover](popover.md),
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
| `back` | The user went back, see [Close it with Back](#close-it-with-back) |
| `pull` | The user pulled a panel down on a phone |
| `extra-action` | The user chose the `extraAction` of a confirm dialog |
| `done` | The action of a confirm dialog ended well, or a tour came to its end |
| `hidden` | An `Activity` of React or `Covered` hides the page of the part, see [Keep a page](../../start.md#keep-a-page-for-its-next-visit) |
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

## Keep the text of the user

A dialog, a drawer, a reader and a popover keep the text that a user typed and did not save. A press outside does nothing
then. `Escape`, Back, a pull and the close button do not close the part. In place of this, a line at its bottom asks "Your
text is not saved." with "Keep writing" and "Discard". `Escape` also means "Keep writing". Then the user is back at the same
place in the text.

[A note that does not get lost](../../../examples/open-and-close/unsaved.tsx)

You do nothing for this. The part looks at its fields for text: a `textarea`, an `input` for text, email, address,
telephone, number or password, and an element with `contenteditable`. A search field and a [Combobox](../forms/combobox.md)
do not count. A field also does not count if it has its first value again, if your form resets it, or if it is not in the
part any more.

`DialogClose` and your `open={false}` always close the part. So close it from your code after you save the text.

Set `unsaved` if your code knows more:

- `unsaved={true}` always asks, for example after the user changed a checkbox, or in a later step of a form.
- `unsaved={false}` never asks, for example if you save each letter.

## Move the focus

The normal focus starts at the first field. A dialog, a drawer or a reader without a field starts at its text: the arrow
keys scroll it, and `Tab` goes to the first control. After the closing, the focus goes back to the button that opened the
part.

Set `initialFocus` to the ref of a different control. Set `finalFocus` if the user goes on at a different place. With `false`, the focus does not move. Then your code must move it.

[A dialog that starts at its second field](../../../examples/open-and-close/focus.tsx)

`finalFocus` can also be a function, for a control that is new in the page after the closing. It gives the element, or
`null` for the normal place.

[The focus goes to a new tag](../../../examples/open-and-close/new.tsx)

A menu, a context menu, a command palette, a lightbox and a tour have only `finalFocus`. A combobox and a hover card
have none of the two, because the focus stays in the field or on the link.

## Close it from your code

Keep `open` in your application, with `onOpenChange`. Then each part of your code can close it. A change that comes
from your code does not call `onOpenChange`.

## Close it with Back

On a phone, a user closes a part with Back. Put one `BackProvider` around your application. Then Back closes the open part
before it leaves the page. With two open parts, it closes the newest one first. `cancel()` also refuses this closing.

[Parts that Back closes](../../../examples/open-and-close/back.tsx)

A part of your application can stand in the same row, for example a page that opens in the place of its list. Call
`useBackButton(active, close)` in it. While `active` is true, Back calls `close`.

[A page in the place of its list](../../../examples/open-and-close/place.tsx)

The large view of a picture or a diagram covers the page, so it always takes Back, also without a `BackProvider`.

A [Select](../forms/select.md) does not need this. Its list belongs to the browser, and the Back button of a phone
closes it.

A `Dialog`, a `Drawer` or a `Reader` can have an address of its own, for example `#settings`. Then your router closes it.
Set `closeOnBack={false}`, so that it takes no part here. A menu in it still does.

It works together with the router of your application, which gets no event from it. A row of a menu can also open a new page of your
router: the browser is then at this page, and one Back goes to the page before the menu. With a mouse it does nothing, because
an open part would take away the pages for Forward. Set `always` to have it there too. You can change it at any time,
for example with a media query, also while a part is open. A part that opened with the pointer
alone takes no part.

## Find what is open

Each open part has the attribute `data-nd-popup` with its kind: `choice-menu`, `choices`, `combobox`, `confirm`, `dialog`,
`drawer`, `hover-card`, `lightbox`, `menu`, `popover`, `reader`, `search` or `tour`. The attribute goes away when the closing starts.
A tooltip does not have it.

```ts
const busy = document.querySelector('[data-nd-popup]') !== null;
```

## Change the layer

All windows and popups have the `z-index` of the token `--nd-layer`, which is 10. If your application has fixed parts with
a higher one, change the token in one place.

```css
:root {
  --nd-layer: 100;
}
```

## Keys

The keys that the user presses in an open part do not reach the page. So a key of your application, for example `J` for the
next row, does nothing there. A combination with Control, Command or Alt still reaches the page. `Escape` closes only the
part that is above all others.

## Properties

[BackProviderProps](../../../../packages/ui/src/components/back-provider.tsx#BackProviderProps)

The second value of `onOpenChange`:

[OpenDetails](../../../../packages/ui/src/components/popup.ts#OpenDetails)
