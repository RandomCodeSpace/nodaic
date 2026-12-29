---
title: Dates
description: Date and time controls, and how they write a date.
order: 1100
---

The date controls are in the package `@nodaic/dates`. Load its styles one time, after the
[styles of `@nodaic/ui`](../start.md). `DatesTranslation` translates its texts. See
[Languages](../languages.md). The names of days and months come from the `locale` property.

```ts
import '@nodaic/dates/styles.css';
```

[A date and the text that the application gets](../../examples/dates/iso.tsx)

| You want | Component |
| --- | --- |
| A month that is always visible | [Calendar](calendar.md) |
| One date | [Date picker](date-picker.md) |
| A start and an end | [Date range picker](date-range-picker.md) |
| A time | [Time input](time-input.md) |

## Know what an ISO date is

All values are ISO dates: a text with year, month and day, for example `2026-12-29`. The type is `IsoDate`.
Two ISO dates compare as texts, so `start <= end` is correct.

An ISO date is a day, not a moment. It has no time and no time zone. A `Date` of JavaScript is a moment, and a
time zone can change its day. So the controls do not use `Date` in their values, and the server and the
browser show the same day. If you need the moment of an event, keep it with its time zone in your application.

## Calculate with days

`addDays` gives the day that is some days later, or earlier with a negative number.

[A date and 30 days later](../../examples/dates/add.tsx)
