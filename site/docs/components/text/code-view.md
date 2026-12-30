---
title: Code view
description: A complete file with line numbers, fast also for 50,000 lines.
order: 404
---

[A file with 50,000 lines](../../../examples/code-view/basic.tsx)

Use it to show a file. For some lines of code or a command, use a [CodeBlock](code-block.md). For the changes of a file,
use a [Diff](../data/diff.md).

The view scrolls by itself. Give it a height with `className`. Without one, it is as high as its content, and never higher
than the window.

## Find a text

The find function of the browser sees the complete file up to 5,000 lines or 400,000 letters. In a longer file, only the
lines near the screen are in the page, so the find function does not see the others. Give the user a search of your own
there, [as below](#show-the-places-of-a-search). The view decides by itself, and all other things are the same.

A copy always has the complete text between its two ends, also of lines that are not in the page. Ctrl+A in the view
selects the complete file.

A line shows its first 100,000 letters, and says how many more there are.

## Go to a line

`line` is a number, or the first and the last line of a range. The view goes there and lights the lines. A new value goes to
the new place. To go to the same line again, give `jump` a new value.

If the line is not there yet, for example while the file loads, the view waits for it.

## Keep the place of the reader

`scrollRef` is the box that scrolls. Keep its `scrollTop` in the `scroll` event, and set it in a layout effect. The view is
at this place from the first moment, also in a file with very many lines.

[Two files that keep their place](../../../examples/code-view/place.tsx)

## Color the code

The view does not read a language. It asks your highlighter for the lines, in one of two forms. In a long file, it asks
only for the lines near the screen. Keep the function the same while the colors are the same, so that no line draws again.

| Property | What you give for a line |
| --- | --- |
| `tokens` | Parts with a `kind`, as for a [CodeBlock](code-block.md#color-the-code) |
| `html` | The HTML of highlight.js or Prism |

The parts of a line must have exactly its text. If not, the line has no colors.

The view does not put the HTML into the page. It reads the names of the classes and makes parts from them. A line with
something else in it, for example a link or a script, has no colors. A `style` has no effect, because the colors come from
the look.

A line with more than 10,000 letters has no colors.

## Mark changed lines

`added` and `removed` are lists of lines and ranges. Each line has a sign and its color.

[Two changes](../../../examples/code-view/changes.tsx)

## Select lines

With `selected` and `onSelectedChange`, a press on a number selects its line. Shift selects up to a second line. A press on
the only selected line clears it. The application keeps the value, for example in the address of the page.

[A link to some lines](../../../examples/code-view/select.tsx)

A person can still select a part of the text with the mouse.

## Show the places of a search

`marks` are the places that your search found: a `line`, and `from` and `to` in its text, as for `text.slice(from, to)`.
`currentMark` is the present one, as its place in the list. The view goes to it.

[Find in a file](../../../examples/code-view/search.tsx)

## Break long lines

Without `wrap`, long lines scroll to the side and the numbers stay. With `wrap`, they break. When the width changes, the
first line on the screen stays there.

[Notes with a long line](../../../examples/code-view/wrap.tsx)

In a file above the limit of the find function, the view measures a line only when it shows. Until then, the scroll bar
uses an estimate.

## Show a state

| `state` | What it shows |
| --- | --- |
| `ready` | The lines, or that the file is empty. This is the normal state |
| `loading` | A place for the lines. With `code`, the last lines stay |
| `cut` | The lines, and that they are only the first ones |
| `binary` | That the file is not a text |
| `failed` | What went wrong, and a button if you give `onRetry` |

`message` replaces the text of a state.

[All states](../../../examples/code-view/states.tsx)

## Use the keyboard

The view is one stop for the Tab key.

| Key | What it does |
| --- | --- |
| Arrow keys, Page Up, Page Down, Home, End | Scroll |
| Ctrl+A, Cmd+A | Selects the text of the complete file |
| Enter | Selects the first line on the screen, or clears the selected lines |
| Shift+Up, Shift+Down | Selects one line more or less |
| Alt+Up, Alt+Down | Goes to the line above or below |

The last three work with `onSelectedChange`. A screen reader hears which lines are selected.

## Properties

The view also accepts the attributes of a `section`.

[CodeViewProps](../../../../packages/ui/src/components/code-view.tsx#CodeViewProps)

[CodeMark](../../../../packages/ui/src/components/code-lines.ts#CodeMark)

[CodeToken](../../../../packages/ui/src/components/code-token.tsx#CodeToken)
