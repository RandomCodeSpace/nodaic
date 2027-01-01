---
title: Choice menu
description: A choice from a list, with the values that belong to it, for example a printer with its paper.
order: 751
---

[A printer with its paper and its quality](../../../examples/choice-menu/basic.tsx)

Use it if each option has values of its own. The options stand at the start, with a search. The values of the chosen option
stand beside them. For one choice without values, use a [Menu](menu.md) or a [Select](../forms/select.md).

A choice does not close the menu, so a person can set all of it. `Escape`, the button and a press outside close it.

## Give the options

`groups` has the options. The `label` of a group is above its options, and its `hint` says what the quiet words of the options
mean. An option can have an `icon`, a small `mark` after its name, and a `hint` at the end. If an option is off, say why with
`reason`. Keep the same array between two renders. Then a choice draws only two rows and the values.

`foot` is a line below the list, for example with the number of hidden options and a link.

## Give the values

`values` is a function. It gets an option and returns its values, or an empty list. Each value has a `label`, `options`, and a
`value` that your application keeps. If an option has no values, say it in its `note`. A long `reason` of a value that is off
stands below its name, with all its words.

The menu calls the function for each option when it opens. So it knows the room that it needs, and it does not change its
size when a person chooses a different option.

## Add settings for all options

`settings` stand below the two columns. There are three kinds:

- `options` with a `value`: a few short choices. An `icon` shows while its choice is chosen. `note` is a line that says what the chosen one does. `warning` says what a
  person must know before the choice. With `tone: 'attention'`, the chosen words have the color of attention.
- `checked`: a switch. `detail` are quiet words after its name.
- `text`: a fact, with links or buttons in `actions`.

[Settings below the list](../../../examples/choice-menu/settings.tsx)

With `beside`, a setting stands on the line of the setting before it while there is room. On a phone, it stands below it.

If the choices say what they are for, set `hideLabel`. Then only a screen reader has the name, and the small "i" of `info` stands
after the choices. With `showIcons`, each choice shows its icon, and `iconTone` gives the icon its color. An icon is 14 px wide:
give an icon of a different library this size.

[Two settings on one line](../../../examples/choice-menu/beside.tsx)

## Keep it outside of a field

If its button is in a field, give the field as `anchor`. The menu then stands 6 px outside of the field, at its edges, and
never covers the words in it. If there is not enough room, the list scrolls. The values and the settings stay in view.

[A menu at a field](../../../examples/choice-menu/anchor.tsx)

## Show the choice in the button

`ChoiceButton` is a button for this menu. It shows the `icon` of the option, its name, quiet words in `detail` and an arrow.

`marks` are one or two states. Each mark lies over the end of the picture before it, with a thin gap between them. This gap
is a real gap, so it is right on each ground. A screen reader says the `label` of each mark after the name. In a narrow place,
the quiet words go first, then the name, and then the arrow. The picture and its marks stay.

[Buttons with marks](../../../examples/choice-menu/button.tsx)

A shield is for what is permitted, and a circle is for all other states. An `icon` in a mark can also be one character. The
button accepts the other properties of a [Button](../actions/button.md).

## On a phone

In a window that is less than 40 rem wide, the menu is a sheet at the bottom. The values are cells below the chosen option. A
press on the dark ground, a pull down on the handle and the Back button of the phone close it. A screen reader and a keyboard
also have a button for this. It shows while it has the focus.

## Use the keyboard

| Key | What it does |
| --- | --- |
| A letter | Goes to the search, from each place in the menu |
| Up, Down | Go to a different option, or to a different value |
| Right | Goes from the options to the values. Left goes back. From right to left, it is the opposite |
| Enter | Takes the option or the value |
| Space | Takes the value |
| Tab | Goes to the values, to the settings, and then out of the menu |
| Escape | Closes the menu |

The menu is a `dialog` for a screen reader, because a `menu` cannot have a search or a switch. The search is a `combobox` with
the options as its `listbox`, and each value is a `listbox` too. So a move only reads an option, and `Enter` takes it.

## Properties

The other attributes go to the menu.

[ChoiceMenuProps](../../../../packages/ui/src/components/choice-menu.tsx#ChoiceMenuProps)

[ChoiceMenuGroup](../../../../packages/ui/src/components/choice-menu.tsx#ChoiceMenuGroup)

[ChoiceMenuOption](../../../../packages/ui/src/components/choice-menu.tsx#ChoiceMenuOption)

[ChoiceMenuValues](../../../../packages/ui/src/components/choice-menu-values.tsx#ChoiceMenuValues)

[ChoiceMenuSetting](../../../../packages/ui/src/components/choice-menu-settings.tsx#ChoiceMenuSetting)

[ChoiceButtonProps](../../../../packages/ui/src/components/choice-button.tsx#ChoiceButtonProps)
