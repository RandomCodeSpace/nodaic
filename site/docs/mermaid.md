---
title: Diagrams
description: Write a diagram as Mermaid text. It gets the look, the scheme and the font of your page.
order: 6
---

[Mermaid](https://mermaid.js.org) is a short text for a diagram. Write a diagram as such a text first. For steps
that a person moves or connects, or for thousands of steps, use a [Graph](graph.md).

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

While a text grows, for example in the answer of an assistant, the last correct diagram stays. If the text is not
a diagram, the part shows the text, and `onFault` gives the line.

## Show a diagram without a script

`MermaidPicture` makes the diagram on the server or in a build. It works in a server component, and the browser
loads no code. It has all kinds in it, so do not use it in the browser.

```tsx
import { MermaidPicture } from '@nodaic/graph/mermaid';

<MermaidPicture text={text} label="How a run starts" />;
```

## See the kinds

All kinds of Mermaid 12.1 work. Here are some of them.

```mermaid
sequenceDiagram
  accTitle: A user starts a run
  autonumber
  actor U as User
  participant S as Server
  participant D as Store
  U->>S: Start run 1482
  S->>D: Save
  D-->>S: Saved
  S-->>U: Run started
```

```mermaid
stateDiagram-v2
  accTitle: The states of a run
  direction LR
  [*] --> Queued
  Queued --> Running
  Running --> Passed
  Running --> Failed
  Failed --> Queued: try again
  Passed --> [*]
```

```mermaid
erDiagram
  accTitle: The data of a run
  USER ||--o{ RUN : starts
  RUN {
    string id PK
    date begin
    string user_id FK
  }
```

```mermaid
pie showData
  accTitle: The results of 100 runs
  "Passed" : 72
  "Failed" : 16
  "Stopped" : 12
```

The [Mermaid documentation](https://mermaid.js.org/intro/syntax-reference.html) has the words for each kind.

## Open a flowchart as a graph

`readFlowchart` gives the nodes and the edges of a text, each with a place. Then a person can move and connect
them.

[A graph from a text](../examples/mermaid/graph.tsx)

## Name the diagram

Set `label`, or write `accTitle` in the text. A screen reader says this name. Write `accDescr` to say what the
diagram shows. Without it, a screen reader can read the text of the diagram.

## Know what does not come in

- **Colors.** The look gives the colors, because a color from the text is correct on only one background. `style`,
  `classDef` and `linkStyle` do nothing.
- **Code.** A text cannot bring a script, HTML, a picture or a font. A link can go to `http`, `https` and
  `mailto`. The diagram has no `style` attribute, so it works with the strictest [content policy](policy.md).
  Thus you can show a text from a user or an assistant.

The library [Pele](https://pele.run) reads the texts and draws the kinds that are not a flowchart.

## Properties

[MermaidProps](../../packages/graph/src/mermaid/mermaid.tsx#MermaidProps)

[MermaidPictureProps](../../packages/graph/src/mermaid/picture.tsx#MermaidPictureProps)
