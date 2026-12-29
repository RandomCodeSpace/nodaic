import type { Tone } from '@nodaic/ui';
import type { ReactNode } from 'react';

export interface GraphPoint {
  x: number;
  y: number;
}

export interface GraphSize {
  width: number;
  height: number;
}

/** What a step is. It is a small mark in place of the dot, or in the station. */
export type GraphKind =
  | 'decision'
  | 'store'
  | 'terminal'
  | 'circle'
  | 'double-circle'
  | 'document'
  | 'data'
  | 'subroutine'
  | 'preparation'
  | 'manual';

/** A node before it has a place. `layoutGraph` gives it one. */
export interface GraphItem {
  id: string;
  /** The name. A line break in it stays, and a long name gets more lines. */
  label: string;
  /** One short line below the label. Write the state here, because a color alone is not sufficient. */
  detail?: string | undefined;
  /** The state. `info` means that it runs now. */
  tone?: Tone | undefined;
  kind?: GraphKind | undefined;
  /** An icon in place of the dot, or in the station. It is stronger than `kind`. */
  icon?: ReactNode;
  /** The id of the group that has this node. */
  group?: string | undefined;
  /** An address. The node is a link in `GraphPicture`. In `Graph`, a press selects the node. */
  href?: string | undefined;
  /** `layoutGraph` gives a long name a larger size. Give it for own content. The normal size is 142 x 56. */
  size?: GraphSize | undefined;
}

export interface GraphNode extends GraphItem {
  /** The corner at the top and at the start of the line. From right to left, that is the right corner. */
  position: GraphPoint;
}

/** A quiet panel behind the nodes that have its id in `group`. It is as large as its nodes need. */
export interface GraphGroup {
  id: string;
  label: string;
  /** The id of the group that has this group. */
  parent?: string | undefined;
}

export interface GraphEdge {
  /** Necessary only if two nodes have more than one connection. */
  id?: string | undefined;
  /** The id of a node or of a group. */
  from: string;
  /** The id of a node or of a group. */
  to: string;
  label?: string | undefined;
  tone?: Tone | undefined;
  /** Nobody went this way yet. */
  open?: boolean | undefined;
  line?: 'dotted' | 'thick' | undefined;
  /** The flow shows the direction of a connection. Add an arrow if a connection can also go back. */
  arrow?: 'end' | 'both' | undefined;
  /** The form of the arrow. Without it, the arrow is a triangle. */
  head?: 'cross' | 'circle' | undefined;
  /** How many steps the connection is long, at least. Only `layoutGraph` uses it. */
  length?: number | undefined;
  /** Points between the two nodes. `layoutGraph` adds them, so that a long line does not cross a node. */
  via?: readonly GraphPoint[] | undefined;
  /** The point of `via` that has the label. `layoutGraph` keeps this space free. */
  labelAt?: GraphPoint | undefined;
}

/**
 * `right` is the direction of the text, and `left` is against it. From right to left, a graph to the `right`
 * goes to the left side of the screen.
 */
export type GraphDirection = 'right' | 'left' | 'down' | 'up';
