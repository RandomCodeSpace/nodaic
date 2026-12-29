---
title: Pagination
description: Moves between the pages of a long list.
order: 701
---

[Pages of invoices](../../../examples/pagination/basic.tsx)

Use it when a list is too long for one page. If each page has an address, give it with `href`.

## Use real links

Set `href` to a function that gives the address of a page. Then the user can open a page in a new tab.
Give the number of this page as `value`.

[Links to pages](../../../examples/pagination/links.tsx)

## Show the items of the page

Set `value` and `onValueChange`.

[A list that changes](../../../examples/pagination/controlled.tsx)

## Name the navigation

`label` is necessary, for example "Pages of invoices". On a narrow screen, the numbers become one text such
as "3 / 12".

## Properties

The pagination also accepts the attributes of a `nav`.

[PaginationProps](../../../../packages/ui/src/components/pagination.tsx#PaginationProps)
