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

/** A node before it has a place. `layoutGraph` gives it one. */
export interface GraphItem {
  id: string;
  label: string;
  /** One short line below the label. Write the state here, because a color alone is not sufficient. */
  detail?: string | undefined;
  /** The state. `info` means that it runs now. */
  tone?: Tone | undefined;
  /** An icon in place of the dot, or in the station. */
  icon?: ReactNode;
  /** Give it if the content is not a label with a detail. The normal size is 142 x 56. */
  size?: GraphSize | undefined;
}

export interface GraphNode extends GraphItem {
  /** The corner at the top and at the start of the line. From right to left, that is the right corner. */
  position: GraphPoint;
}

export interface GraphEdge {
  /** Necessary only if two nodes have more than one connection. */
  id?: string | undefined;
  from: string;
  to: string;
  label?: string | undefined;
  tone?: Tone | undefined;
  /** Nobody went this way yet. */
  open?: boolean | undefined;
  /** The flow shows the direction of a connection. Add an arrow if a connection can also go back. */
  arrow?: 'end' | 'both' | undefined;
  /** Points between the two nodes. `layoutGraph` adds them, so that a long line does not cross a node. */
  via?: readonly GraphPoint[] | undefined;
}

/** `right` is the direction of the text. From right to left, the graph also goes to the left. */
export type GraphDirection = 'right' | 'down';
