---
title: Code files
description: The lines of one or many files, changes or complete files. Fast for hundreds of files.
order: 513
---

[100 changed files](../../../examples/code-files/basic.tsx)

`CodeFiles` shows changed lines and complete files in one view. The view scrolls by itself, and only the lines near the
reader are in the page. So 400 files with 30,000 lines open as fast as one file.

Give the view a height with `className`. Without one, it is as high as its content, and never higher than the window.

For one block of code or a command, use a [CodeBlock](../text/code-block.md).

## Give the files

`files` is a list of data. Each file has a `path` and one of these:

| Property | What it is |
| --- | --- |
| `hunks` | The changed lines. `parseDiff` makes them from a unified diff |
| `code` | A complete file, as one text or as a list of lines |
| `state` | Why there are no lines, [as below](#show-a-state) |

[The output of a Git command](../../../examples/code-files/patch.tsx)

When a file changes, give a new list. Keep the same `hunks` or `code` for each file that did not change. Then only the new
lines draw again, and the first line that a person sees stays in its place.

`parseDiff` never throws. If the text is wrong, the result has a `fault` with a `reason` and a `line`. The files have all
that comes before this line.

| `reason` | What it means |
| --- | --- |
| `no-diff` | The text is something else |
| `wrong-line` | A line does not belong to its hunk |
| `incomplete` | The text ends in the middle of a hunk |

## Put the files in groups

Give `groups` in place of `files`, for example for the files that are committed and the others. A group has an `id` and its
`files`. All else is optional:

| Property | What it is |
| --- | --- |
| `title` | A line above the files. Without it, the group has no line |
| `level` | The level of the title as a heading: 2 to 6. Without it, 3 |
| `detail` | Quiet words beside the title, for example "2 files, 2 commits" |
| `content` | Something of your own below the title, for example the commits |

[Committed and not committed changes](../../../examples/code-files/groups.tsx)

The title and the content scroll away with the files. Only the head of a file stays at the top.

The same path can be in two groups. Then each one folds, has remarks and is found on its own. To name one of them, give the `id`
of its group as `group`: in `places`, `selected`, `marks`, `reverted`, `start` and `goTo`. Without a `group`, the first file with
this path counts. `onLinesPress` gives the group in its object. `aside`, `hunkActions`, `onSeen` and the other callbacks with a
path get it as their last value.

## The head of a file

The head stays at the top while the lines of its file are in view. A press on it folds the file, and the head does not move
below the pointer. A file with `viewed` starts folded. A remark with typed words stays below the head of a folded file.

A tag shows the status of the file, but not for a normal change. `statusTag` shows it always, or never. `aside` gives
something for the end of the head, for example a checkbox. The head is one line while the name of the file has room.

`heads={false}` takes the heads away. Use it only if the panel around one file has its name.

## Long lines

In a narrow view and in a `sheet`, long lines break. With a new width, the line that a person reads stays in its place. In a wide view of a different `variant`, each file scrolls to the side alone,
and its numbers stay. `wrap` sets one of them for all widths.

A line shows its first 100,000 letters, and says how many more there are.

## Old and new side by side

With `sideBySide`, the old lines stand at the left and the new ones at the right, from a width of the view of 1,100 px. A changed
line stands beside its new form. In a more narrow view there is one column, and the application does nothing for it.

`onSideBySideChange` says when the two sides come or go. So a switch in your application can say that there is no room for them.

[Old and new side by side](../../../examples/code-files/sides.tsx)

Long lines always break in this form. A remark stands below its own side. A selection stays on the side where it starts, so a
copy has only this side. A press on a line without a change gives the `new` side, as in one column. A complete file always has
one column.

## Control the view

`control` is a ref with these functions:

| Function | What it does |
| --- | --- |
| `goTo(file, lines?, side?)` | Goes to a file, a line or a range, and opens a folded file. `file` is a path, or a path and its group. If the line is not there yet, the view waits for it |
| `nextChange(step?)` | Goes to the next change, or with -1 to the one before, also in a different file |
| `foldAll()`, `openAll()` | Folds or opens all files. The file that the reader looks at stays in view |
| `openFind()` | Opens a line with a field for `find`, above the files |
| `find(text, step?)` | Marks a text in all files and goes to it. It gives the place and the number of all matches |

The find function of the browser sees only the lines near the reader. So give the user a search with `openFind`, or with `find` and
a field of your own. The search has a line of its own above the files, only while it is open, and the lines stay where they are. It
has the place and the number of all matches. Enter goes to the next one, Shift+Enter to the one
before, and Escape closes it. It goes to a match with each letter. If the complete word has no result, the view goes back to the place
where the reader was. With `search="keys"`, Ctrl+F and Cmd+F open the bar while the focus is in the view, and a
second press opens the search of the browser. Without it, the view takes no keys.

During a search, `onNeedLines` also asks for the files with the state `waiting`, at most 20 at the same time. Until all are there, the
bar shows a plus sign behind the number, for example "1 of 12+".

`onSeen` gets the path of the first file in view, for example to mark it in a list of files.

With `memory`, the view keeps its place, the folded files and the open old lines for the next visit. `start` says where the first visit starts.

[A file with 50,000 lines](../../../examples/code-files/file.tsx)

The lines of a jump keep a mark until the next jump. A screen reader says that the first one is the present line.

## Color the code

The view does not read a language. `colors` gets a line and its file. It gives the parts of the line with a `kind`, as for a
[CodeBlock](../text/code-block.md#color-the-code), or the HTML of highlight.js or Prism. The view asks only for lines that a
person sees, and only when the scroll ends. When you have new colors, give a new function.

The parts must have exactly the text of the line. If not, the line has no colors. The view does not put the HTML into the
page: it reads the names of the classes. A line with more than 10,000 letters has no colors.

## Put something below a line

With `onLinesPress`, each number is a button. With a finger, all of the line is the button. Shift and a press select a range.

`places` is a list of your own places. Each one has an `id`, a `path`, a `side` and a `line`: `old` for a removed line, and
`new` for all others. `renderPlace` draws it below its line. If the line is not there, `isLost` is true, and the place stands at
the start of the file.

[Remarks on lines](../../../examples/code-files/remarks.tsx)

A new place takes the focus. While a person writes in it, it stays in the page, also if the person scrolls far away. The next
letter brings it back into view. A field with typed words stays in the page until its file goes away.

`LineRemark` shows a remark, and `LineRemarkField` is the field for a new one. It starts with one line and grows with its text. The application keeps the texts. If you take
a file away, keep the text of its open remark too.

`selected` marks some lines, for example the ones in the address of the page.

[A link to some lines](../../../examples/code-files/select.tsx)

`marks` gives lines a color, for example the ones of a script that a person must look at before it runs. `label` says to a screen
reader what the color means. Show the reasons near the code too, because a color alone does not say them.

[Lines with a color](../../../examples/code-files/marks.tsx)

## Add buttons to a hunk

`hunkActions` gives the buttons for each hunk. With an `icon`, the label goes away in a narrow part. A screen reader still
says it. Set `busy` while an action runs. Give an `offReason` to switch a button off and to say why.

With `onMoreLines`, a button shows some unchanged lines before the hunk. It gets the numbers of these lines in the new file.
`withMoreLines` puts them into the hunks.

[Undo a part, and show more lines](../../../examples/code-files/hunks.tsx)

## Show the changes in a complete file

| Property | What it is for |
| --- | --- |
| `addedLines` | New lines, as numbers and ranges. Each one has a plus sign and its color |
| `removedLines` | Lines that are still in `code`, but a change takes them away |
| `gone` | Lines that are not in the file any more, with their place |

Each entry of `gone` has the old `lines`, and `before`: the number of the line that is at this place now. For the end of the
file, it is one more than the last line. A small button at the end of the line shows how many lines are gone. A press shows them
at their place. `onGoneOpenChange` runs each time that they open or close. A copy and a search do not have them.

[A file with its changes](../../../examples/code-files/gone.tsx)

With `defaultGoneOpen`, these lines show from the start, and a press on the button hides them.

`hunkActions` puts a bar above each change, for example "Change 1 of 2", with your buttons at its end. A change is all new and old
lines without an unchanged line between them. Its hunk has only these lines, and its `oldStart` and `newStart` are the numbers of
the next line in each file. So a patch of it needs no lines around it. For bars without buttons, set `hunkBars`. `nextChange` goes
to these bars.

For a remark on an old line, give a place the `side` `old` and the number of the line in the old file. It then stands below this
line, also if the line is gone.

The view finds the numbers of the old file from `gone` and `addedLines`. So give all changes of the file.

[Each change with its buttons](../../../examples/code-files/changes.tsx)

## Show a state

| `state` | What it shows |
| --- | --- |
| `ready` | The lines, or that the file is empty. This is the normal state |
| `waiting` | A place for the lines. When it comes near, `onNeedLines` asks for them |
| `loading` | A place for the lines. With `hunks` or `code`, the last lines stay |
| `large` | That the file is large, with a button that asks `onNeedLines` for the lines |
| `failed` | What went wrong, with a button that asks `onNeedLines` again |
| `cut` | The lines, and that more of them exist |
| `binary` | That the file is not a text |
| `unchanged` | That the text did not change, for example if only the name is new |
| `whitespace` | That only white space changed |

`message` replaces the text of a state. For a file without lines, `added` and `removed` give the numbers in its head.

[All states](../../../examples/code-files/states.tsx)

## Put it in a panel or in a text

The view has a closed ground and 16 px at its sides, so it can stand at the edges of a page. With `flush`, its cards are in one line with the other
parts of the page, and the 16 px lie in the space beside them. The page needs that space: with less
than 16 px beside it, the view ends at the edge of the window, and its cards start farther in than the other parts. Only the `variant`
`well` has `flush`. In a panel that has only the files,
set `variant="plain"`. Then the lines have no ground, no corners and no edge, and the panel is their surface. A panel with a
different ground sets the variable `--nd-surface`.

[A change in a panel](../../../examples/code-files/panel.tsx)

For a panel with many files, set `variant="sheet"`. The head of each file is then a bar of 32 px on the ground of the panel: the name
first, then its folder, and at the end the counts and `aside`. All code is on the lightest ground, and a line has one number. A
file with `viewed` has a quiet name.

In a narrow panel, the folder gives way first, then the words of a `Checkbox` in `aside`, and then the name. The box and the
buttons always stay in view. Up to 560 px, each `Tag` in `aside` goes to a line below the name.
With large letters and few of them in the width, the counts and `aside` have the line below the name, and the buttons of a hunk use
more than one line.

[Many files in a panel](../../../examples/code-files/sheet.tsx)

With `size="small"`, it is as high as its lines and does not scroll. It shows 400 lines, and then a button that shows all.

[A change in a text](../../../examples/code-files/small.tsx)

## Show only the numbers

`DiffCount` shows how many lines were added and removed. A side with 0 does not show, and with two zeros nothing shows. A
screen reader hears "12 added, 3 removed". For a small bar, use a [DiffMeter](meters.md).

[A list of changed files](../../../examples/code-files/count.tsx)

## Take a part back

[A part that a person takes back](../../../examples/code-files/revert.tsx)

When a person takes a hunk back, take it out of the file and put the part into `reverted`, with the `oldStart` of the hunk as its
`line`. One line stands in its place, with "Undo", and what the reader looks at does not move. Keep the file in the list,
also without a hunk. On `onUndoRevert`, give the hunk again.

For a complete file, leave the `line` out. The head of the file is then its only line, with "Undo" at the end. You can take the file
out of `files` in the same step: the view knows where it was, and the line stays at that place. Only a file that is not in `files`
when the view starts needs `after`, the path of the file that was before it. With `groups`, give the `group` too, and keep the group in the list, also without files.

[A file that a person takes back](../../../examples/code-files/revert-file.tsx)

After the press, the focus goes to "Undo", and after "Undo" to the head of the file.

## Use the keyboard

Tab goes to the view, and then to the heads and their controls in the order of the files, also to the ones that are not in
the page yet. The numbers together are one stop. If the part with the focus goes away, the focus goes to the line or to the
head of the file. If the file goes away, it goes to the head of the file that takes its place.

| Key | What it does |
| --- | --- |
| Arrow keys, Page Up, Page Down, Home, End | Scroll the view |
| Enter, Space on a head | Folds or opens the file |
| Up, Down on a head | Go to the head of the file before or after it |
| Ctrl+A, Cmd+A | Selects the text of the present file |
| Up, Down on a number | Go to the line above or below |
| Home, End on a number | Go to the first or the last line of the file |
| Enter, Space on a number | A press on the line. With Shift, on a range |
| Ctrl+Enter, Cmd+Enter in a remark | Adds the remark |
| Escape in a remark | Goes back to the line. An empty remark closes |

All other keys are for your application, for example `j` and `k` for the next change. A copy has only the text of the lines,
also of lines that are not in the page.

## Properties

The view also accepts the attributes of a `div`, and `DiffCount` those of a `span`.

[CodeFilesProps](../../../../packages/ui/src/components/code-files.tsx#CodeFilesProps)

[CodeFile](../../../../packages/ui/src/components/code-files-plan.ts#CodeFile)

[CodeGroup](../../../../packages/ui/src/components/code-files-plan.ts#CodeGroup)

[CodeFilesControl](../../../../packages/ui/src/components/code-files.tsx#CodeFilesControl)

[CodeLines](../../../../packages/ui/src/components/code-files-plan.ts#CodeLines)

[CodePlace](../../../../packages/ui/src/components/code-files-plan.ts#CodePlace)

[CodeReverted](../../../../packages/ui/src/components/code-files-plan.ts#CodeReverted)

[CodeLine](../../../../packages/ui/src/components/code-files.tsx#CodeLine)

[CodeFilesAction](../../../../packages/ui/src/components/code-files-part.tsx#CodeFilesAction)

[CodeGone](../../../../packages/ui/src/components/code-lines.ts#CodeGone)

[CodeToken](../../../../packages/ui/src/components/code-token.tsx#CodeToken)

[LineRemarkProps](../../../../packages/ui/src/components/line-remark.tsx#LineRemarkProps)

[LineRemarkFieldProps](../../../../packages/ui/src/components/line-remark.tsx#LineRemarkFieldProps)

[DiffHunk](../../../../packages/ui/src/components/diff-parse.ts#DiffHunk)

[DiffLine](../../../../packages/ui/src/components/diff-parse.ts#DiffLine)

[ParsedDiff](../../../../packages/ui/src/components/diff-parse.ts#ParsedDiff)

[DiffFault](../../../../packages/ui/src/components/diff-parse.ts#DiffFault)

[DiffCountProps](../../../../packages/ui/src/components/diff-count.tsx#DiffCountProps)
