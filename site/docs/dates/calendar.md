---
title: Calendar
description: One month that is always visible, to select a day.
order: 1101
---

[A day for a release](../../examples/calendar/basic.tsx)

Use it when the month is the main thing on the screen. In a form, use a [Date picker](date-picker.md): it
needs less room, and the user can type the date.

## Limit the days

Set `min`, `max` and `unavailable`.

[Working days of January](../../examples/calendar/limits.tsx)

## Use the form of a country

Set `locale`. It gives the names and the first day of the week.

[A calendar in German](../../examples/calendar/locale.tsx)

## Name the calendar

Its name is "Calendar". Set `aria-label` to say what the day is for. The arrow keys move the day, and Page Up
and Page Down move the month.

## Properties

The calendar also accepts the attributes of a `div`.

[CalendarProps](../../../packages/dates/src/calendar.tsx#CalendarProps)
