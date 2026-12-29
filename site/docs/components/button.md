---
title: Button
description: Use a button to start an action. Give it a short label that tells people what will happen.
order: 5
---

## Start an action

Use one primary button for the main action in a view. Press the button to change
the count. You can also use Enter or Space when the button has focus.

[Try the counter](../../examples/count.tsx)

## Wait for an action

Set `busy` while the action runs. The button keeps focus and ignores other presses.
Change the label to tell people what the app is doing.

[Try the save button](../../examples/save.tsx)

> [!TIP]
> To go to a different page, use `ButtonLink` with an `href`.

## Properties

`Button` accepts native button attributes except `value`. It also accepts these properties.

[Read ButtonProps](../../../packages/ui/src/components/button.tsx#ButtonProps)
