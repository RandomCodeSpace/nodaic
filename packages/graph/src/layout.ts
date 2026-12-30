import type { EndOf, GroupsOf, NodesOf } from './closed.ts';
import { layoutWith } from './layered.ts';
import type { GraphDirection, GraphEdge, GraphGroup, GraphItem, GraphPoint, GraphSize } from './types.ts';

export interface LayoutOptions<Group extends GraphGroup = GraphGroup> {
  direction?: GraphDirection;
  /**
   * The groups. The nodes of a group stay together.
   * @shown readonly GraphGroup[]
   */
  groups?: GroupsOf<Group>;
  /** The space between two steps, in pixels. */
  gap?: number;
  /** The space between nodes of the same step, in pixels. */
  sideGap?: number;
}

export interface GraphLayout<
  Node extends GraphItem,
  Edge extends GraphEdge,
  Group extends GraphGroup = GraphGroup,
> {
  nodes: (Node & { position: GraphPoint; size?: GraphSize | undefined })[];
  edges: (Edge & Pick<GraphEdge, 'via' | 'labelAt'>)[];
  groups?: readonly Group[];
}

/**
 * Gives each node a place, so that the edges go forward and cross each other as little as possible. A long
 * name gets a larger size.
 */
export function layoutGraph<
  const Node extends GraphItem,
  const Edge extends GraphEdge,
  const Group extends GraphGroup = never,
>(
  nodes: NodesOf<Node, Group>,
  edges: readonly (Edge & GraphEdge<NoInfer<EndOf<Node, Group>>>)[],
  options: LayoutOptions<Group> = {},
): GraphLayout<Node, Edge, Group> {
  return layoutWith(nodes, edges, options, {});
}
