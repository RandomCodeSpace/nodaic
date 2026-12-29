---
title: Avatar
description: A picture or the initials of a person or a thing.
order: 506
---

[People of a project](../../../examples/avatar/basic.tsx)

Use it to show who did something. For a state, use a [Dot](dot.md).

## Show a group

Use `AvatarGroup`. With `max`, a number stands for the others.

[A team of six](../../../examples/avatar/group.tsx)

## Use a picture

Set `src`. If the picture fails, the initials show.

[A picture of a project](../../../examples/avatar/picture.tsx)

## Name each person

`name` is necessary. It is the text for a screen reader. `AvatarGroup` needs a `label`.

## Properties

`Avatar` accepts the attributes of a `span`, and `AvatarGroup` those of a `div`.

[AvatarProps](../../../../packages/ui/src/components/avatar.tsx#AvatarProps)

[AvatarGroupProps](../../../../packages/ui/src/components/avatar.tsx#AvatarGroupProps)
