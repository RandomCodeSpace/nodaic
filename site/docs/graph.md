---
title: Graph
description: Show steps and their connections. Move, zoom, connect and delete, also from the keyboard.
order: 7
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

## Move, connect and delete

The graph does not change your data. It calls you, and you decide.

[A graph that you can change](../examples/graph/edit.tsx)

- `onMove` gets the new positions at the end of a movement.
- `onConnect` gets the two ids. To connect, drag from a port to a node, or press one port and then the other.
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

[A layout to the right or down](../examples/graph/layout.tsx)

A way back goes around the nodes, and so does an edge to its own node. Two edges between the same nodes need
an `id` each. They get a line of their own.

## Show a large graph

Only the nodes near the view are in the page. If they are too small to read, the graph draws a picture of all
of them. Use `minimap` to show where the user is.

[5,000 nodes](../examples/graph/large.tsx)

## Show your own content

`renderNode` gets your node, with all its fields. Give each node a `size`, because the graph does not measure
the content.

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

[LayoutOptions](../../packages/graph/src/layout.ts#LayoutOptions)
