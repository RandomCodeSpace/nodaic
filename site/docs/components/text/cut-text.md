---
title: Cut text
description: One line that is cut in the middle if there is no room. Its end always stays.
order: 409
---

[Long names in a narrow place](../../../examples/cut-text/basic.tsx)

Use it for a name with an important end, for example of a branch or a path. For the name of a file that a person can open, use
a [File link](file-link.md).

The browser cuts the text, so no script measures it. The page has the complete text one time: a copy, a search in the page and
a screen reader get all of it.

`end` is the number of characters that always stay, normally 11. A short text, and a text from right to left, are cut at their
end. Give a `title` if a person with a mouse must be able to read the complete text there.

## Properties

The other attributes go to the element.

[CutTextProps](../../../../packages/ui/src/components/cut-text.tsx#CutTextProps)
