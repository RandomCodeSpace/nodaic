---
title: EdgeBar
description: A head or a foot that stays in its box, with a soft edge only while content is behind it.
order: 311
---

[A head and a foot in a card](../../../examples/edge-bar/basic.tsx)

Use it for the title or the buttons of a box that scrolls. At rest it has no line, so a short text looks calm. While
content is behind it, a soft edge comes. In the look Transit, the edge also has a line.

The head of the panel in a [Workspace](workspace.md) and the field below a [Conversation](../../chat/conversation.md)
already have the same edge.

## Put it into the box

Put a head before the content, with `side="top"`, and a foot after it, with `side="bottom"`. Both go directly into the box
that scrolls. The bar finds this box by itself. Without such a box, it stays with the page.

The bar is 44 px high, and higher if its content is. If a control gets the focus, the browser scrolls it beside the bar
and not behind it.

## Put it beside the box

If the bar must stay outside of the box, give the box in `of`. One head can also stand above more than one box. Then the
edge comes above each box that has content behind the bar.

[Two columns below one head](../../../examples/edge-bar/columns.tsx)

`of` takes a ref, or a list of refs. The ref can be empty at the start, and its box can change or go away. If a list in the
box scrolls in place of the box, the bar sees that too.

## Use a color of your own

The bar has the color of the surface that it stands on: the page, a panel, a card, a window or a popup. If your own box has
a different color, say it one time:

```css
.board {
  background: #dfe8f5;
  --nd-surface: #dfe8f5;
}
```

Do not change this value often, for example in a movement. All parts in the box inherit it, so the browser looks at each of
them again.

## Properties

It also accepts the attributes of a `div`.

[EdgeBarProps](../../../../packages/ui/src/components/edge-bar.tsx#EdgeBarProps)
