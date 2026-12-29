---
title: Date range picker
description: A start and an end that the user types or selects in one calendar.
order: 1103
---

[The period of a report](../../examples/date-range-picker/basic.tsx)

Use it for a period. Both days are in the range. For one day, use a [Date picker](date-picker.md).

## Offer common periods

Set `shortcuts`, for example to `defaultShortcuts`. `lastDays` makes one of your own.

[Periods for one press](../../examples/date-range-picker/shortcuts.tsx)

## Read the range

`onValueChange` runs when the range has a start and an end, and with `null` when both fields are empty.

[A count of the days](../../examples/date-range-picker/value.tsx)

## Limit the days

Set `min`, `max` and `unavailable`. The start and the end must be possible days. The days between them can be
days that are not available, for example a weekend. If your range must not contain such a day, check it and set
`error`.

A shortcut that goes past `min` or `max` stops there. If its start or its end is then not available, the user
cannot press it.

## Send it with a form

Set `startName` and `endName`. A form gets two ISO texts. The range is optional without `required`, but the
browser does not send half a range. If the picker is not in the form, set `form` to the `id` of the form.

## Show an error

Set `error` for a rule of your own. The control says by itself when the end is before the start.

[A period that is too long](../../examples/date-range-picker/error.tsx)

## Label the fields

`label` is necessary, and the control is not in a `Field`. The two fields have the names "Start" and "End".

## Properties

The picker also accepts the attributes of a `div`.

[DateRangePickerProps](../../../packages/dates/src/date-range-picker.tsx#DateRangePickerProps)

[DateShortcut](../../../packages/dates/src/shortcuts.ts#DateShortcut)

[DateRange](../../../packages/dates/src/iso.ts#DateRange)
