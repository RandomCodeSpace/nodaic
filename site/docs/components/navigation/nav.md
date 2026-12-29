---
title: Nav
description: Links to the pages of an application, as tabs or as a list.
order: 700
---

[Tabs for the main pages](../../../examples/nav/tabs.tsx)

Use `NavTabs` in a bar and `NavList` in the rail of a [Shell](../layout/shell.md). To change the view on one
page, use [Segmented](../forms/segmented.md). For the pages of a long list, use
[Pagination](pagination.md).

## List the pages of a part

`NavList` has a title above its links. Put `NavItem` in it.

[A list in a rail](../../../examples/nav/list.tsx)

## Show a state beside a link

Set `mark` for a mark before the text and `detail` for a short value after it.

[Projects with a state](../../../examples/nav/marks.tsx)

## Name each navigation

`NavTabs` needs `aria-label`. The title of a `NavList` is its name. Mark the current page: set
`aria-current="page"` in `NavTabs`, and `current` on a `NavItem`.

## Properties

`NavItem` also accepts the attributes of an `a`. `NavTabs` and `NavList` accept those of a `nav`.

[NavTabsProps](../../../../packages/ui/src/components/nav.tsx#NavProps)

[NavListProps](../../../../packages/ui/src/components/nav.tsx#NavListProps)

[NavItemProps](../../../../packages/ui/src/components/nav.tsx#NavItemProps)
