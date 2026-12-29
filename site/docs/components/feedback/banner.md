---
title: Banner
description: A message for the complete page, at its top, that the user can close.
order: 601
---

[News about maintenance](../../../examples/banner/basic.tsx)

Use it for a message about the complete page or application. For a message about one part, use a
[Note](note.md).

## Offer an action

Set `actions` to buttons or links.

[A trial that ends](../../../examples/banner/actions.tsx)

## Remember that it was closed

Set `open` and `onOpenChange`, and save the value.

[A banner that can come back](../../../examples/banner/controlled.tsx)

## Name the banner

`title` is also the name of the region. Without a title, give `aria-label`. Add
`role="alert"` for a message that a screen reader must say at once.

## Show a state that lasts

With `lasting`, there is no close button, for example for "No connection". Your application takes the banner away.

## Properties

The banner also accepts the attributes of a `section`.

[BannerProps](../../../../packages/ui/src/components/banner.tsx#BannerProps)
