---
title: Date picker
description: One date that the user types or selects in a calendar.
order: 1102
---

[The day of a payment](../../examples/date-picker/basic.tsx)

Use it for one date in a form. For a start and an end, use a [Date range picker](date-range-picker.md). For a
day of birth, the user types the date: the calendar is not necessary.

## Send it with a form

Set `name`. A form gets the ISO text.

[A form with a date](../../examples/date-picker/form.tsx)

## Use the form of a country

Set `locale`. The field shows and reads the date in that form, and always reads the ISO form too.

[A British and a German date](../../examples/date-picker/locale.tsx)

## Limit the days

Set `min`, `max` and `unavailable`. The field says when a typed day is not possible.

[A day in the next weeks](../../examples/date-picker/limits.tsx)

## Label the field

Put it in a [Field](../components/forms/field.md). Alt and the down arrow open the calendar.

## Properties

The picker also accepts the attributes of an `input`.

[DatePickerProps](../../../packages/dates/src/date-picker.tsx#DatePickerProps)
