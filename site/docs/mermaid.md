---
title: Diagrams
description: Write a diagram as Mermaid text. It gets the look, the scheme and the font of your page.
order: 6
---

[Mermaid](https://mermaid.js.org) is a short text for a diagram. Write a diagram as such a text first. For steps
that a person connects or deletes, or for thousands of steps, use a [Graph](graph.md).

```mermaid
flowchart LR
  accTitle: From an idea to a release
  A([Idea]) --> B[Build] --> C{Correct?}
  C -->|yes| D([Release])
  C -->|no| B
```

A flowchart looks the same as a `Graph`: cards in Paper, and a metro map in Transit. All other kinds have the
lines, the boxes and the colors of the look. The same text is correct in each look and scheme.

## Show a diagram

The diagrams are in the package of the graph. Load its styles after the styles of `@nodaic/ui`.

```ts
import '@nodaic/graph/styles.css';
```

`Mermaid` shows a text that can change. It loads only the code for the kind of diagram in the text.

[A diagram that follows your text](../examples/mermaid/edit.tsx)

## Show the answer of an assistant

`MermaidBlock` is a diagram with a head, as a code block has one. The head has a title, a button that copies the text,
and a button for a view that fills the window. In that view, a person zooms with Ctrl or Command and the wheel, with two
fingers or with the keys `+`, `-` and `0`.

Without a title, the head says the kind, for example "Flowchart". In a narrow place, only a screen reader reads this name, so
that the head keeps one line. A title of your own always shows.

[A diagram that can move](../examples/mermaid/answer.tsx)

A flowchart with 60 steps or less has a switch with three views:

- `live`: a person can move a step with the pointer, or with Shift and an arrow key. The lines follow. A press on a step
  shows its lines and makes the others quiet. "Reset layout" puts all steps back.
- `picture`: a drawing. A short press opens the large view. All other kinds are always a picture.
- `source`: the text.

`defaultView` is the first view, and it is `picture` without your choice. The code that moves the steps loads only for
`live`. Until then, and if it does not load, the block shows the picture. Then the switch says it, and the next choice of the
live view tries again. Set `views` to leave a view out. With one view, there is no switch. `aside` puts your own things in the head.

In a [ViewerPlace](components/layout/viewer-place.md), the large view stands in the place of the content and not in a window.
The Back button of the browser closes it in both.
The code of the large view loads with its first press. After 300 ms, the button shows that it waits. If the person does something
else before it is there, also with the wheel, it does not open.
If the code does not load, the button says it, and the next press tries again.

A flowchart in a text is at most 320 pixels high. If it needs a little more space, it becomes smaller, but its
letters keep 10 pixels or more. If it needs more space, it starts at its first step, its edge is soft where it goes on, and the large view shows the rest. All other kinds
show complete. The buttons for the zoom come with the pointer or the focus.

In a place of 560 pixels or less, for example on a phone, a person sees the complete flowchart. If it goes to the side and
would become too small, it goes from top to bottom there. Then it can be 560 pixels high. Only a very large flowchart
starts at its first step, as in a wide place. The width of the place decides this, not the width of the window. `Mermaid`
and `MermaidPicture` do the same without a limit for the height. The large view keeps the direction of the text.

A plain wheel, the Space key and one finger always move the page, and not the diagram. In the large view, a part of
the drawing always stays in the window.

## Show a text that is not complete

Set `growing` while more of the text comes. The text shows as it is, and the drawing comes when the text is complete. A
text that is not complete is often wrong, and a drawing for each new word would move the page.

```tsx
<MermaidBlock text={part.text} growing={!part.isComplete} />
```

## Keep the page in its place

A page can have many diagrams. Each one draws when it comes near the view, one after the other, and waits while the page
scrolls. Before that, its place is free, so nothing moves. The height comes from the last time, or it is a guess from the
text.

- `onDrawn` gives the size of the drawing. If you keep it, give it back in `height` at the next visit. Then the place is
  correct from the start.
- `ahead` finds the heights also while the diagrams are far away. Then a fast scroll to a diagram that nobody saw moves
  nothing, and `onDrawn` runs early.
- `fallback` is what the place shows until the drawing comes. Without it, the place is empty.

With `ahead`, the page measures one diagram after the other, and the nearest one is first. It does this only while the
page has nothing to do: it waits while a person scrolls, types or presses, while a diagram near the view draws, and while
the page is hidden. It keeps only the height, so the drawings need no memory. For 50 diagrams, this takes about a second.
A text with more than 6,000 characters waits until it is near, unless it is a flowchart. A diagram that has a `height`
is not measured.

```tsx
<MermaidBlock text={text} height={saved?.height} onDrawn={save} ahead />
```

A page keeps its last 50 drawings, so a diagram that comes back is there at once.

## Show a text that nobody checked

An assistant makes small mistakes. The diagram repairs the usual ones: brackets in a name without quotes, round quotes, a
wrong arrow and the marks of a code block. A wrong line for a color never stops a diagram.

If a text has a different mistake, the reason and the text show in the place of the diagram, and `onFault` gives you the
`kind`, the `message` and the `line`. If you change the text and it is wrong for a moment, the last correct diagram stays.

A text can also be too large. The most is 100,000 characters, 1,000 connections and 10 seconds. `limits` makes the first
two smaller, for example `limits={{ text: 20_000, edges: 300 }}`. A large flowchart gets its layout in a worker, so the
page always answers.

> If your content policy has `worker-src`, it must permit `'self'`. Without the worker, a flowchart with more than 150
> connections shows its text.

## Show a diagram without a script

`MermaidPicture` makes the diagram on the server or in a build. It works in a server component, and the browser
loads no code. It has all kinds in it, so do not use it in the browser.

```tsx
import { MermaidPicture } from '@nodaic/graph/mermaid';

<MermaidPicture text={text} label="How a run starts" />;
```

## See the kinds

All 33 kinds of Mermaid 12.1 work. [Kinds of diagrams](mermaid-kinds.md) has one example of each, and says what is
different from the official pictures.

## Open a flowchart as a graph

`readFlowchart` gives the nodes and the edges of a text, each with a place. Then a person can move and connect
them.

[A graph from a text](../examples/mermaid/graph.tsx)

## Name the diagram

Set `label`, or write `accTitle` in the text. A screen reader says this name. Write `accDescr` to say what the
diagram shows. Without it, a screen reader can read the text of the diagram.

## Know what does not come in

- **Colors.** A color of the text becomes the nearest tone of the look, because the color itself is correct on only one
  background. Red in `style`, `classDef` or `linkStyle` becomes the red of the look, green its green, and grey is neutral.
  The names `info`, `success`, `warning`, `attention` and `danger` of a class are tones too.
- **Themes.** A theme, a font and a width of a line do nothing.
- **Links into your application.** Only a complete address with `https`, `http` or `mailto` is a link, and it opens in a
  new tab. An address such as `/logout` is not a link.
- **Code.** A text cannot bring a script, HTML, a picture or a font. The diagram has no `style` attribute, so it works
  with the strictest [content policy](policy.md). Thus you can show a text from a user or an assistant.

The library [Pele](https://pele.run) reads the texts and draws the kinds that are not a flowchart.

## Translate the texts

Put `GraphTranslation` around your application, or give `words` to one diagram. The names of the kinds, the views and the
faults are there too.

## Properties

[MermaidBlockProps](../../packages/graph/src/mermaid/block.tsx#MermaidBlockProps)

[MermaidProps](../../packages/graph/src/mermaid/mermaid.tsx#MermaidProps)

[MermaidPictureProps](../../packages/graph/src/mermaid/picture.tsx#MermaidPictureProps)
