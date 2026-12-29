---
title: Time input
description: A time of day in hours and minutes.
order: 1104
---

[The start of a backup](../../examples/time-input/basic.tsx)

It is the time input of the browser. It shows 12 or 24 hours as the system of the user does, and a phone shows
its own picker. The value is always hours and minutes with 24 hours, for example `16:30`. The type is `Time`. It has no date and
no time zone.

## Read the time

`onValueChange` gives `null` while the time is empty or not complete.

[The time that the application gets](../../examples/time-input/value.tsx)

## Limit the time

Set `min` and `max`. Set `step` for the minutes from one time to the next.

[Office hours in quarters](../../examples/time-input/limits.tsx)

## Label the field

Put it in a [Field](../components/forms/field.md). If the time zone is important, write it in the label.

## Properties

The input also accepts the attributes of an `input`.

[TimeInputProps](../../../packages/dates/src/time-input.tsx#TimeInputProps)
