---
title: Icons
description: All icons of Nodaic with their names.
order: 800
---

[All icons](../../examples/icons/all.tsx)

Use an icon to help find an action again. An icon alone is not clear to all people, so give it a text where
there is room.

## Put an icon in a button

[An icon with a text and alone](../../examples/icons/button.tsx)

## Change the size

An icon is `1rem` wide and takes the color of the text. Set `--nd-icon-size` in your class to change the size.

[A large icon](../../examples/icons/size.tsx)

## Name the control, not the icon

An icon is decoration: a screen reader does not say it. The control that holds it needs a text or a
`label`.

## Properties

Each icon takes the attributes of a `span`, except `children`. It uses the font from the style sheet.
Keep the `fonts` folder beside `styles.css` if you copy the files yourself. A bundler does this for you.
