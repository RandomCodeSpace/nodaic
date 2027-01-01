---
title: Inline form
description: A form that opens in the page, with a foot that stays in view.
order: 222
---

[Add a host](../../../examples/inline-form/basic.tsx)

Use it below the title or the row that it belongs to, so that a person still sees the page. For a short task that has nothing to do
with the page, use a [Dialog](../overlays/dialog.md).

The first field gets the focus when the form opens. When it goes away, the focus goes back. If the button that opened it is gone,
the control in the place of the form gets the focus. While a person scrolls the fields, the
foot with the `actions` stays at the lower edge.

Set `onCancel` and take the form away there. Escape calls it only while nobody wrote in the form, so give a "Cancel" button too. Say in `note` what is still missing.

## Properties

The form also accepts the attributes of a `form`.

[InlineFormProps](../../../../packages/ui/src/components/inline-form.tsx#InlineFormProps)
