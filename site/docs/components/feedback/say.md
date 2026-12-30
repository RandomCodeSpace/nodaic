---
title: Say
description: A short result at a control, which goes away by itself.
order: 605
---

[A button that says what it did](../../../examples/say/basic.tsx)

`say()` is a function. Call it from any code with the control and a few words. A screen reader says the words too.

```tsx
<Button onClick={(event) => say(event.currentTarget, 'Nothing to do')}>Remove old files</Button>
```

Use it for a result that belongs to one control, and that the person can miss. For a result with an action, or for something
that ends later, use a [Toast](toast.md). For a fault that the person must read, use a [Note](note.md).

## Know what it does

- It stands above the control, or below it if there is no room, and always in the window.
- It takes no focus and no press. A press goes to what is below.
- It stays for 3 to 8 seconds: a longer text stays longer. While the pointer is on it, it waits.
- The next bubble takes its place, so there is never more than one.

`say()` gives a function that closes the bubble earlier. With `null` in the place of the control, it does nothing.
