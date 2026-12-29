---
title: Duration
description: A length of time, which can also count.
order: 513
---

[How long a build took](../../../examples/duration/basic.tsx)

Give the length in milliseconds as `value`. The text has at most two units. With `short`, it has only the largest one,
for example "28m". With `precise`, a time below one second is in milliseconds, for example "340ms".

## Count while something runs

Give the start as `since`. The text then changes each second. Give `value` when the work is complete.

[A time that counts](../../../examples/duration/live.tsx)

All times of a page use one clock. The clock stops when no time counts, and in a page that nobody sees. So a page can
have many of them. A screen reader does not say each second.

## Translate the units

Set `durationUnits` and `locale` in [Translation](../../languages.md).

## Properties

`Duration` also accepts the attributes of a `time`.

[DurationProps](../../../../packages/ui/src/components/duration.tsx#DurationProps)
