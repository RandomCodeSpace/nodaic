---
title: Theme
description: Gives one part of a page its own look or scheme.
order: 307
---

[One card in Transit](../../../examples/theme/basic.tsx)

Use it for a part that must differ from the page, for example a preview. For a complete page, set the
attributes on the `html` element. See [Looks and schemes](../../looks.md).

## Change only the scheme

Set `scheme`. Keep the look of the page in `look`.

[A dark part](../../../examples/theme/scheme.tsx)

## Keep the look in menus and dialogs

A menu or a dialog that opens from a part of the theme gets the same look. You do not need to set it again.

Popups are in an element at the end of `body`, and not in the theme. Thus no part of the page can cover them or
cut them. This element has the look, the scheme, the direction and the language of the theme. It does not have
your class or your styles. For your own values, make a look with its own name.

[A hint that opens](../../../examples/theme/portal.tsx)

## Keep the contrast

The theme paints its own background and text color. Do not set other colors on it.

## Properties

The theme also accepts the attributes of a `div`.

[ThemeProps](../../../../packages/ui/src/components/theme.tsx#ThemeProps)
