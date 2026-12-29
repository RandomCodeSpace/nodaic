---
title: Relative time
description: How long ago something was, with the full date in a tooltip.
order: 514
---

[Three dates](../../../examples/relative-time/basic.tsx)

Give the moment as `date`: a `Date`, a number in milliseconds, or a text such as `2026-03-02T09:14:00Z`. After one week,
the text is the date. A press or the pointer shows the full date.

The text follows the clock of the page. It uses the same clock as a [Duration](duration.md), and an old date uses none.

## Know the text of the server

A server does not know the time zone of the reader. So its HTML has the date in UTC, and the browser changes it when the
page starts.

## Write it in your language

Set `locale` in [Translation](../../languages.md) for all dates, or on one component.

## Properties

`RelativeTime` also accepts the attributes of a `time`.

[RelativeTimeProps](../../../../packages/ui/src/components/relative-time.tsx#RelativeTimeProps)
