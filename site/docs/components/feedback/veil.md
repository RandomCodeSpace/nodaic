---
title: Veil
description: Lies over a part that loads again. The old content stays visible.
order: 606
---

[A list that loads again](../../../examples/veil/basic.tsx)

Put it around content that a filter, a page or a new question replaces. While `loading` is true, the old content stays in its place
and becomes dim. Nothing jumps when the veil comes and goes.

| The part | Use |
| --- | --- |
| Has content, and loads new content | `Veil` |
| Has no content yet, and its form is known | [Skeleton](skeleton.md) |
| Is a button or a small place | [Spinner](spinner.md) |

## Know what it does

- Nobody can use the content while it loads, from the first moment on.
- The veil shows after 0.3 seconds, so a short wait shows nothing. A screen reader hears the `label` then.
- The mark stands in the middle of the part. In a high part, it stays in view.

## Keep the focus

If the focus is in the content, the veil holds it for this time. After that, the focus goes back to where it was. If your
application makes new elements for the same things, give the control an `id` that stays. Then the new control gets the focus.
If the person goes to a different place in the meantime, the focus stays there.

## Properties

`Veil` also accepts the attributes of a `div`.

[VeilProps](../../../../packages/ui/src/components/veil.tsx#VeilProps)
