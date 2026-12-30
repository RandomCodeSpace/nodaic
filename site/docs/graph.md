---
title: Graph
description: Show steps and their connections. Move, zoom, connect and delete, also from the keyboard.
order: 8
---

A graph shows steps and what comes after them. In Paper, a step is a card and a thin curve connects two
cards. In Transit, a step is a station on a metro line. Your data is the same in both looks.

[A graph with four steps](../examples/graph/first.tsx)

## Show a first graph

The graph is a package of its own. Load its styles after the styles of `@nodaic/ui`.

```ts
import '@nodaic/ui/styles.css';
import '@nodaic/ui/paper.css';
import '@nodaic/graph/styles.css';
```

Give `Graph` a `label`, the `nodes` and the `edges`. A node has an `id`, a `label` and a `position` in
pixels. An edge goes `from` one id `to` a different id.

- `tone` is the state. `info` means that a step runs now.
- `detail` is one short line. Write the state there too, because a color alone is not sufficient.
- `open` on an edge means that nobody went this way yet.
- `kind` says what a step is, for example `decision` or `store`. It is a small mark in place of the dot, and a
  screen reader says it. `icon` puts your own icon there.

The `direction` is `right`, `left`, `down` or `up`. On a page from right to left, `right` and `left` turn
around.

If you write the nodes in the code, TypeScript knows their ids. Then a wrong id in `from`, `to`, `group` or
`selected` does not compile. An id from a server is a normal text. An edge to a node that is not there is not
shown.

The box is 24 rem high. Set a different height with your own CSS.

## Look at a graph

The first view shows the complete graph. Drag the empty space to move it. Pinch, or hold Ctrl or Command and
scroll, to zoom. The plain wheel scrolls the page, as in each other part of it.

| Key | What it does |
| --- | --- |
| Arrow keys | Go to the next node along an edge, or to the node beside it |
| Enter | Select the node |
| Alt and an arrow key | Move the view |
| + and - | Zoom |
| 0 | Show the complete graph |

Below the graph, a list with all nodes and connections waits for screen readers. A graph with more than 300
nodes lists the selected nodes and the first nodes in the view, up to 100.

### Put a graph in a text

A graph in an article or in an answer is there to read, and it must not take the keys and the fingers of the page. Set
`embedded`: then the ground has no dots, a node shows its state with the color of its card, and the buttons come with the
pointer or the focus, in a corner without a node. The graph is never larger than its normal size. If it has too little space, it starts at its first
node, and its edge is soft where it goes on. Space and one finger move the page, and two fingers move the
graph. With a finger, there is only one button, after a zoom: it brings the first view back. A press on a node makes the
lines of all other nodes quiet, and Escape ends this. `onTouch` runs when a person
moves or zooms the graph, and `onReset` adds a "Reset layout" button. For a Mermaid text, [MermaidBlock](mermaid.md) does
all of this.

## Move, connect and delete

The graph does not change your data. It calls you, and you decide.

[A graph that you can change](../examples/graph/edit.tsx)

- `onMove` gets the new positions at the end of a movement.
- `onConnect` gets the two ids. Only with it, a node shows its ports. To connect, drag from a port to a node, or press one port and then the other.
- `onDelete` gets the nodes and the edges. Keep the old data, so that the user can go back.

An action without its function is not possible, and `readOnly` stops all of them. `canConnect` can refuse a
connection.

| Key | What it does |
| --- | --- |
| Shift and an arrow key | Move the node |
| C, then Enter on a different node | Connect the two nodes, or delete that connection |
| Delete | Delete what is selected |
| Escape | Stop, or select nothing |

## Let the graph find the positions

`layoutGraph` puts each step after the steps that it needs. It is in a file of its own, so an application
that does not use it does not load it.

[A layout in four directions](../examples/graph/layout.tsx)

A long name gets more lines and a larger node, and a line break in a name stays. The size is the same on the
server and in the browser, because the layout does not ask the font.

A way back goes around the nodes, and so does an edge to its own node. Two edges between the same nodes need
an `id` each. They get a line of their own.

## Put nodes in groups

A group is a quiet panel with a title behind its nodes. Give the `groups` to the graph and to `layoutGraph`,
and write the id of the group in the `group` of each node. With `parent`, a group is in a different group. `tone` gives
the panel a state.

[Two groups that follow their nodes](../examples/graph/groups.tsx)

The panel is as large as its nodes need, so it has no position of its own. An edge can go `from` or `to` a
group. An edge between a group and its own content is not shown.

## Say more with a line

- `line` is `dotted` or `thick`.
- `arrow` is `end` or `both`. Without it, the line has no arrow.
- `head` changes the arrow to a `cross` or a `circle`.
- `length` is the smallest number of steps that the edge is long. Only `layoutGraph` uses it.

```mermaid
flowchart LR
  accTitle: The kinds of lines
  A[Order] ==>|thick| B[Payment]
  A -.->|dotted| C[Offer]
  B --o D[Bill]
  C --x E[Refused]
```

## Show a large graph

Only the nodes near the view are in the page. If they are too small to read, the graph draws a picture of all
of them. Use `minimap` to show where the user is.

[5,000 nodes](../examples/graph/large.tsx)

## Show your own content

`renderNode` gets your node, with all its fields. Give each node a `size`, because the graph does not measure
the content. The content stays in its box, so it cannot cover a different node. Return nothing to keep the
label.

[Nodes with an avatar and a meter](../examples/graph/own.tsx)

## Show a picture

`GraphPicture` has the same look, but it does not move and needs no script. It works in server components and
in HTML for a mail or a report. `Graph` shows the same picture until its script is there. The diagrams in
this documentation are such pictures.

```mermaid
flowchart LR
  accTitle: Two ways to show a graph
  A[Your data] --> B[GraphPicture]
  A --> C[Graph]
  B --> D[Server HTML]
  C --> D
  C -->|later| E[A graph that moves]
```

Give a node an `href`, and it is a link in the picture. In `Graph`, a press selects a node, so there is no link.
An address that is not safe, such as `javascript:`, is left out. With `target="_blank"`, the link opens in a new tab.

## Read a Mermaid flowchart

The page [Diagrams](mermaid.md) shows how to write a flowchart as text. `readFlowchart` gives its `nodes`, `edges`,
`groups` and `direction` for `Graph` or `GraphPicture`.

It reads the groups, the directions, the forms of the nodes, the lines and the links. The form of a node
becomes its `kind`, and a form without a kind gets the normal dot. A color becomes the nearest `tone`.

```mermaid
flowchart LR
  accTitle: An order in a shop
  start([Order]) --> paid{Paid?}
  subgraph shop [Shop]
    paid -->|yes| pack[Pack]
    pack --> stock[(Stock)]
  end
  subgraph office [Office]
    paid -->|no| letter@{ shape: doc, label: "Letter" }
  end
```

Some parts of Mermaid have no effect:

- The `direction` in a group. The complete graph has one direction.
- An icon of Font Awesome, because its font is not there.
- `call` in a `click`, and the tip of a link. A link needs a complete address, and opens in a new tab.

## Translate the texts

Put `GraphTranslation` around your application, and give it the `words` that you want to change. For
`GraphPicture`, use its `words` property.

## Know what is inside

The movement comes from [React Flow](https://reactflow.dev), a library with the MIT license. Its project asks
to keep the small link in the corner, or to buy a subscription.

## Properties

[GraphProps](../../packages/graph/src/graph.tsx#GraphProps)

[GraphPictureProps](../../packages/graph/src/picture.tsx#GraphPictureProps)

[GraphNode](../../packages/graph/src/types.ts#GraphNode)

[GraphEdge](../../packages/graph/src/types.ts#GraphEdge)

[GraphGroup](../../packages/graph/src/types.ts#GraphGroup)

[LayoutOptions](../../packages/graph/src/layout.ts#LayoutOptions)
