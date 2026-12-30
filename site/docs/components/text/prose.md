---
title: Prose
description: Gives plain HTML, for example from Markdown, the styles of a long text.
order: 405
---

[Release notes](../../../examples/prose/basic.tsx)

Use it around HTML that you do not write element by element. For one paragraph of your own, use
[Text](text.md).

## Show a table in the text

A plain table also gets styles. For data that the application owns, use a [Table](../data/table.md).

[A text with a table](../../../examples/prose/table.tsx)

A wide table scrolls alone, with a fade at the end that has more. A word in a cell stays in one piece. If a library makes
React elements from your Markdown, use `ProseTable` for the element `table`. Then the table also scrolls with the
keyboard in each browser. A short number or a date in a cell stays in one line, and a
column of numbers stands at the end.

While a `ProseTable` scrolls, its box has the name of the table for a screen reader: its `aria-label`, its `caption` or
the texts of its heads.

Set `boxed` on a `ProseTable` to put the table on a card. More than 12 rows then scroll in the card, below a head that
stays. Without `boxed`, the table stands open in the text.

[A table on a card](../../../examples/prose/boxed.tsx)

A column with sentences keeps some width, and the table scrolls to the side for it. To let the reader sort and filter the
rows, use an [Answer table](../../table/answer-table.md).

[A table with ten columns](../../../examples/prose/wide.tsx)

## Write an answer in a conversation

`compact` has less space, and its titles have the size of the text. `quiet` is smaller and dim, for example for the
thoughts of an assistant.

[An answer with its thoughts](../../../examples/prose/compact.tsx)

## Show a title from Markdown

`strong` gives a short text the weight and the lines of a title, for example a question with code and a link in it. It changes only
the look. For a heading in the outline of the page, use a [Heading](heading.md).

[A question](../../../examples/prose/strong.tsx)

## Mix in components

A component inside the text keeps its own style.

[A note in a text](../../../examples/prose/component.tsx)

For a file in a sentence, use a [File link](file-link.md). For a picture, use a [Prose image](prose-image.md).

## Use a different library

A formula, a drawing and colored code keep the styles of their library. For code, the `pre` must have a class. A block
formula starts where the text starts, and scrolls alone if it is wide.

## Make the text larger

Set `size="large"` for texts that people read for a long time, for example the answers of an assistant. The letters are 15
px high, and 16 px on a touch screen, with more space between the lines.

## Mark what the user finds

The browser can color places in a text without new elements, with the
[CSS Custom Highlight API](https://developer.mozilla.org/docs/Web/API/CSS_Custom_Highlight_API). Nodaic has a style for
the names `nd-found` and `nd-found-current`. Set the attribute `data-nd-find` on the page, or on the part with the text,
while the user searches. Take it away after the search, because the browser needs more time for a long page with it.

```ts
document.documentElement.dataset.ndFind = '';
CSS.highlights.set('nd-found', new Highlight(...ranges));
CSS.highlights.set('nd-found-current', new Highlight(range));
```

To show each equal piece of code while the pointer is on one of them, use the name `nd-same` and the attribute
`data-nd-same`. This mark is quiet, and works only in `code`.

## Keep correct HTML

`Prose` only styles the elements. Give each image an `alt` text and keep the levels of the headings.

## Properties

`Prose` also accepts the attributes of a `div`, and `ProseTable` those of a `table`.

[ProseProps](../../../../packages/ui/src/components/prose.tsx#ProseProps)
