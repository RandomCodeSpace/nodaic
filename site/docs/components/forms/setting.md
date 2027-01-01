---
title: Setting
description: One line for each setting, with its name, what it does, and its control at the end.
order: 220
---

[Features that are on or off](../../../examples/setting/basic.tsx)

Put each `Setting` in a `SettingGroup`. Its `aside`, for example a count or a button, stands at the end of the title, and below the
title if a narrow place has no room for both. A setting that is on or off needs no child: give `checked` and `onCheckedChange`, or
`defaultChecked`. Write in `help` what the setting does, in one line. The complete rule goes into `more`, and a person opens it.
For a finger, "More" has an area of 44 px, which takes nothing from a control below it.

For values that a person writes, use a [Field](field.md) with `row`.

## Say what happened

Set `answer` after a change, and `null` at rest: then the row keeps the room for it, and nothing moves below the pointer while a
change is saved. The answer stands on the line of the name, so the help has the complete width up to the control. The help stays in view. Only a
reason has a line of its own below the help. In a place below 640 px, each answer has a line of its own while it is there, and the name
and the control keep their places.

[The answers to a change](../../../examples/setting/states.tsx)

| `kind` | Meaning |
| --- | --- |
| `saving` | The change is on its way |
| `saved` | It is saved. With `onUndo`, the row has a button that brings the old value back |
| `refused` | It is not saved. Say in `text` why, and what counts now. With `onRetry`, the row has a button |
| `locked` | A rule turned it off. The switch is off too |

A screen reader says that a change is saved or refused, one time and with the name of the setting. Set `null` again when the answer is
old, for example when the page opens again.

A person can press again before the first change is saved: the switch does not wait, because a press that does nothing looks like a
fault. Each press calls `onCheckedChange`. The last one counts, so let an older result not change `checked` or `answer`:

[Two changes, one after the other](../../../examples/setting/saves.tsx)

## Give a different control

For a setting that is on or off, do not give a `Switch`: the setting has its own. Give another control as the child. It gets the title as its name, and the help as its description. The title and the help stay together at the top of a tall control. A `Select` is up to 320 px wide, and a longer value takes a second
line. If the control turns off because
of a rule, set its `disabled` too.

[A choice and a list](../../../examples/setting/controls.tsx)

## Show what belongs to a setting

For settings that count only while the one above them is on, put a `SettingGroup` without a title after it, in the same group. Give it
the name of that setting as its `aria-label`: without a name, it is no group for a screen reader. Its settings start where the name of the one above starts.

[A rule that belongs to a setting](../../../examples/setting/below.tsx)

## Mark a risk

Put the settings that can do harm in a group with `risk`. Set `risk` on a setting while it is on: then the row has the ground of a
warning. The frame of the group goes 17 px over the edges, so that all names start at one line. Leave this room free.

[Settings with a risk](../../../examples/setting/risk.tsx)

## Explain the title

With `info`, a small "i" stands after the title, and its tip has the sentences that explain it. `help` is always visible, so use
it for a fact that changes, for example the time of the last copy. See [Info tip](../overlays/info-tip.md).

## Ask before a loss

Set `question` when a person presses a button that they cannot take back. The question opens in the row. The safe button stands
where the first press was, and has the focus, so a second press does no harm. Escape does the same. See [Question](question.md).

[Sign out](../../../examples/setting/question.tsx)

A `SettingGroup` has a `question` too, for a button in its `aside` that is about all settings of the group.

## Properties

[SettingProps](../../../../packages/ui/src/components/setting.tsx#SettingProps)

[SettingGroupProps](../../../../packages/ui/src/components/setting.tsx#SettingGroupProps)

[Answer](../../../../packages/ui/src/components/answer.tsx#Answer)
