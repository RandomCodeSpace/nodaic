---
title: Fieldset
description: Holds controls that belong together.
order: 216
---

[A billing address](../../../examples/fieldset/basic.tsx)

Use a fieldset when two or more controls have one name. For one control, use a [Field](field.md).

## Show one error for the group

Set `error` for a fault of the controls together.

[A start that is after the end](../../../examples/fieldset/error.tsx)

## Turn all controls off

Set `disabled` on the fieldset.

[A group that is off](../../../examples/fieldset/disabled.tsx)

## Name the group

The `legend` is necessary. A screen reader says it before the first control.

## Properties

The fieldset also accepts the attributes of a `fieldset`.

[FieldsetProps](../../../../packages/ui/src/components/fieldset.tsx#FieldsetProps)
