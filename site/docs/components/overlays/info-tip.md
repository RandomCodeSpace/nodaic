---
title: Info tip
description: A small "i" after a name, with the sentences that explain it.
order: 756
---

[Settings with an explanation](../../../examples/info-tip/basic.tsx)

Most people know after some days what a setting does. So the sentences that explain a name do not stand in the page. They
open with the pointer, with the focus and with a press, also with a finger. Escape closes only the tip.

These texts stay visible in the page: a fact that changes, a fault, the reason why something is off, and what a person loses.

## Give a part its explanation

These parts have `info`, and put the mark after their name: `Setting`, `SettingGroup`, `Field`, `Fieldset`, `Heading`, `Switch`,
`Checkbox`, the options of `RadioGroup` and `CheckboxGroup`, and the groups, values and settings of a `ChoiceMenu`. A screen
reader says the text with the control, also while the tip is closed. A press on the mark does not change the control.

## Put it after your own words

Use `InfoTip` for a name that is not one of these parts. `label` says what it explains: the button has the name "About" and
this text.

[The load of a server](../../../examples/info-tip/alone.tsx)

Write one to three sentences, in paragraphs if they are long. A person can select the words. A link or a button in the tip
cannot get the focus, so put it in the page or in a [Popover](popover.md).

## Properties

[InfoTipProps](../../../../packages/ui/src/components/info-tip.tsx#InfoTipProps)
