---
title: Diff
description: The changed lines of a file, with comments and buttons. Fast for thousands of lines.
order: 513
---

[A changed file](../../../examples/diff/basic.tsx)

`parseDiff` reads a unified diff, for example the output of `git diff`. It gives the files, and each file has the
properties of a `Diff`. You can also make `hunks` yourself.

For one block of code without changes, use a [CodeBlock](../text/code-block.md), and for a
complete file a [CodeView](../text/code-view.md).

## Put it in a panel

The head of a diff stands on the page, as a heading. The card with the lines starts below it: it has the ground of all code, a
quiet line around it and round corners. The path starts on the edge of the card, and `aside` ends on it. The mark of a quiet
button at the end is on the edge, so its ground needs some room beside the card: give a page 16 px or more at its sides.

In a panel that has only the diff, set `variant="plain"`. Then the lines have no ground, no corners and no edge, and the panel is
their surface. The head keeps its space to the edge of the panel.

[A diff in a panel](../../../examples/diff/panel.tsx)

For a file that a person folded, give `hunks={undefined}` with `added` and `removed`. Then only the head shows. Between some
files below each other, keep more space than between a head and its card, for example 16 px or more.

A tag shows the status of the file, but not for a normal change. `statusTag` shows it always, or never.

The head is one line while the name of the file has room. The counts stand behind the name, and `aside` at the end. The path gives way in its folder, and only then `aside` goes to
the next line. The words beside a control in `aside` are quiet, so the name of the file is the strong one.

## Read a text that can be wrong

`parseDiff` never throws. If the text is wrong, the result has a `fault` with a `reason` and a `line`. The files have all
that comes before this line.

| `reason` | What it means |
| --- | --- |
| `no-diff` | The text is something else |
| `wrong-line` | A line does not belong to its hunk |
| `incomplete` | The text ends in the middle of a hunk |

For a large text, call `parseDiff` one time and keep the result. The part compares the `hunks` with the ones from
before, and draws only what is new.

## Show many lines

By default, the page scrolls. With `scroll="box"`, the lines scroll in the part, and its height comes from
`className`.

[5,000 changed lines](../../../examples/diff/large.tsx)

Only the lines near the screen have numbers and colors. All others are there as plain text, so the find function of the
browser, a selection and a copy reach the complete file. A copy has only the text of the lines, without numbers and
signs.

When lines or comments come above the screen, the line that the user reads stays in its place.

With `scroll="box"`, `onPositionChange` tells where the user stopped. Give this value as `defaultPosition` to start there
the next time.

## Add buttons to a hunk

`hunkActions` gives the buttons for each hunk. With an `icon`, the label goes away in a narrow part. A screen reader still
says it. Set `busy` while an action runs. Give an `offReason` to switch a button
off and to say why.

[Undo a part of a change](../../../examples/diff/hunks.tsx)

## Add comments

The application keeps the comments and the open boxes. With `drafts` and `onDraftsChange`, a press on a line or on its number
opens a box. A press that selects a text opens nothing: a double click, or a drag with the mouse. The same is true for a
click with Ctrl, Cmd, Shift or Alt.

[Comments on lines](../../../examples/diff/comments.tsx)

A comment belongs to a `side` and a `line`: `old` for a removed line, and `new` for all others. If the line is not there,
the comment shows above the lines. `lostReason` says why. `detail` has quiet words beside the button that removes the
comment, for example "Not sent yet" for one that only this person sees. In a narrow place, they stand below the text.

A draft has the same properties, with a `text` and an `id` that `Diff` gives. A draft with a `lostReason` stands above the
lines too. The user can read its text, edit it and remove it.

To open a box from the application, for example with a button of a hunk, add one draft to `drafts`. The box takes the
focus. Drafts that are there from the start do not take it.

`commentPlaceholder` is the text in an empty box, and `commentAddLabel` has the words of its button.

An equal comment or draft can come back as an object from before. Thus compare the `id`, and not the objects.

## Show a state

| `state` | What it shows |
| --- | --- |
| `ready` | The lines. This is the normal state |
| `loading` | A place for the lines. With `hunks`, the last lines stay |
| `cut` | The lines, and that more of them exist |
| `binary` | That the file is not a text |
| `unchanged` | That the text did not change, for example if only the name is new |
| `whitespace` | That only white space changed |
| `failed` | What went wrong, and a button if you give `onRetry` |

`message` replaces the text of a state.

[All states](../../../examples/diff/states.tsx)

## Put it in a text

With `size="small"`, it has less space around it. It shows 400 lines, and then a button that shows all.

[A change in a text](../../../examples/diff/small.tsx)

## Show only the numbers

`DiffCount` shows how many lines were added and removed. A side with 0 does not show, and with two zeros nothing shows. A
screen reader hears "12 added, 3 removed". For a small bar, use a [DiffMeter](meters.md).

[A list of changed files](../../../examples/diff/count.tsx)

## Use the keyboard

All lines are one tab stop.

| Key | What it does |
| --- | --- |
| Up, Down | Go to the next line |
| Home, End | Go to the first or the last line |
| Enter, Space | Open a box for a comment |
| Ctrl+Enter, Cmd+Enter | Add the comment |
| Escape | Close the box |

## Properties

The part also accepts the attributes of a `section`, and `DiffCount` those of a `span`.

[DiffProps](../../../../packages/ui/src/components/diff.tsx#DiffProps)

[DiffHunk](../../../../packages/ui/src/components/diff-parse.ts#DiffHunk)

[DiffLine](../../../../packages/ui/src/components/diff-parse.ts#DiffLine)

[DiffHunkAction](../../../../packages/ui/src/components/diff.tsx#DiffHunkAction)

[DiffComment](../../../../packages/ui/src/components/diff.tsx#DiffComment)

[DiffDraft](../../../../packages/ui/src/components/diff.tsx#DiffDraft)

[DiffPosition](../../../../packages/ui/src/components/diff-follow.ts#DiffPosition)

[ParsedDiff](../../../../packages/ui/src/components/diff-parse.ts#ParsedDiff)

[DiffFault](../../../../packages/ui/src/components/diff-parse.ts#DiffFault)

[DiffCountProps](../../../../packages/ui/src/components/diff-count.tsx#DiffCountProps)
