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

Alone, the view is a well: it has the ground of all code and round corners. In a panel that has only the file, set
`variant="plain"`. Then it has no ground, no corners and no edge, and the panel is its surface. The numbers stay over the code
that scrolls to the side, so they need the color of the panel: a part of your own with a different ground sets the variable
`--nd-surface`.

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

The light goes away after a moment, but the lines keep a mark until `line` has a new value or none: a strong number, and an
arrow at the start that points to it. In a range, the arrow is at the first line, and the others have a thin line. A
selected line has a wide bar and a color, so one line can be both. A screen reader says that the first line is the present
one (`aria-current`).

An added or a removed line keeps its clean color: without movement it has no light, only the mark.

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

## Show the changes

[A changed file](../../../examples/code-view/changes.tsx)

| Property | What it is for |
| --- | --- |
| `added` | New lines, as numbers and ranges. Each one has a plus sign and its color |
| `gone` | Lines that are not in the file any more, with their place |
| `removed` | Lines that are still in `code`, but a change takes them away, for example all lines of a deleted file |

Each entry of `gone` has the old `lines`, and `before`: the number of the line that is at this place now. For the end of the
file, it is one more than the last line. A small button at the end of the line shows how many lines are gone, for example "−3". It stays in view when the code
scrolls to the side. A press shows them
at their place. `onGoneOpen` then gets the `before` of the place, for example to make this change the present one.

The old lines have no numbers. They change nothing in the numbers of the file, in a jump and in the selected lines, and a
copy of the code does not have them. The marks of a search are only for the lines of the file.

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

The view is one stop for the Tab key. With `gone`, its buttons together are one more stop.

| Key | What it does |
| --- | --- |
| Arrow keys, Page Up, Page Down, Home, End | Scroll |
| Ctrl+A, Cmd+A | Selects the text of the complete file |
| Enter | Selects the first line on the screen, or clears the selected lines |
| Shift+Up, Shift+Down | Selects one line more or less |
| Alt+Up, Alt+Down | Goes to the line above or below |
| Up, Down on a button of old lines | Goes to the button above or below |

Enter, Shift and Alt work with `onSelectedChange`. A screen reader hears which lines are selected.

## Properties

The view also accepts the attributes of a `section`.

[CodeViewProps](../../../../packages/ui/src/components/code-view.tsx#CodeViewProps)

[CodeGone](../../../../packages/ui/src/components/code-lines.ts#CodeGone)

[CodeMark](../../../../packages/ui/src/components/code-lines.ts#CodeMark)

[CodeToken](../../../../packages/ui/src/components/code-token.tsx#CodeToken)
