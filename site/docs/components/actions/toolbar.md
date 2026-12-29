---
title: Toolbar
description: Holds the commands for one object, with one stop for the Tab key.
order: 103
---

[The commands for a document](../../../examples/toolbar/basic.tsx)

Use a toolbar for three or more commands that the user uses again and again. For two or three buttons,
use a [Button group](button-group.md) or [Actions](../layout/group.md).

## Show which tools are on

Set `pressed` on a command that turns something on. Keep the state in your application.

[Tools that stay on](../../../examples/toolbar/pressed.tsx)

## Put the commands in a column

Set `orientation="vertical"` for a toolbar beside a canvas.

[A vertical toolbar](../../../examples/toolbar/vertical.tsx)

## Name the toolbar

Give it a `label`. The Tab key goes into the toolbar one time. The arrow keys move between the commands,
and Home and End go to the first and the last one.

## Properties

The toolbar also accepts the attributes of a `div`.

[ToolbarProps](../../../../packages/ui/src/components/toolbar.tsx#ToolbarProps)
