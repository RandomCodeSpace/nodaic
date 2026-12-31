---
title: Count filter
description: Counts of a list in one line. A press shows only one kind.
order: 508
---

[Runs with their counts](../../../examples/count-filter/basic.tsx)

Put it above a list, for example [Rows](rows.md). The line says how many there are of each kind, and a press shows only this
kind. A second press on it shows all again. Your application gives the counts and filters the list.

For two to five choices without a number, use [Segmented](../forms/segmented.md). For a number on an icon, use a
[Count](count.md).

## Say what counts

Each option has a `count` and the word after it, for example "4 running". With a `tone`, a point stands before the number. Use
it for the kinds that need a look, and not for all of them.

One option is on, or none. The value is then `null`. Keep an option with the count 0 while it is on, so that a person can press
it again.

## Properties

The line also accepts the attributes of a `div`.

[CountFilterProps](../../../../packages/ui/src/components/count-filter.tsx#CountFilterProps)

[CountOption](../../../../packages/ui/src/components/count-filter.tsx#CountOption)
