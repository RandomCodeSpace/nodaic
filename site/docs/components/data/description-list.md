---
title: Description list
description: Names and their values, for example the details of one record.
order: 501
---

[The details of a run](../../../examples/description-list/basic.tsx)

Use it for the fields of one record. For many records with the same fields, use a [Table](table.md).

## Put the value below the name

Set `orientation="vertical"` for long values.

[Long values](../../../examples/description-list/vertical.tsx)

## Show some facts in a small space

`compact` has small names and no lines. The column of the names is as wide as the longest name, and at most 40%.

[Two facts](../../../examples/description-list/compact.tsx)

## Put the values at the end

`orientation="between"` puts each value at the end of a row of 24 px, for example for numbers in a column. `detail` is a quiet word before the
value, in all orientations. If a [meter](meters.md) shows the values too, start the `label` with a `MeterColor`.

[The time of a run](../../../examples/description-list/between.tsx)

## Show a component as a value

[Values with a tag and a link](../../../examples/description-list/rich.tsx)

## Give each name a value

A screen reader says the name and then the value. If there is no value, write "None".

## Properties

The list also accepts the attributes of a `dl`.

[DescriptionListProps](../../../../packages/ui/src/components/description-list.tsx#DescriptionListProps)

[Description](../../../../packages/ui/src/components/description-list.tsx#Description)
