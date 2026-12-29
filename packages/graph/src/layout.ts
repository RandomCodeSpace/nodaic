import { Graph, layout, type EdgeLabel, type GraphLabel, type NodeLabel } from '@dagrejs/dagre';
import { linksOf } from './data.ts';
import { nodeSize } from './geometry.ts';
import type { GraphDirection, GraphEdge, GraphItem } from './types.ts';

export interface LayoutOptions {
  direction?: GraphDirection;
  /** The space between two steps, in pixels. */
  gap?: number;
  /** The space between nodes of the same step, in pixels. */
  sideGap?: number;
}

export interface GraphLayout<Node extends GraphItem, Edge extends GraphEdge> {
  nodes: (Node & { position: { x: number; y: number } })[];
  edges: (Edge & Pick<GraphEdge, 'via'>)[];
}

/** Gives each node a place, so that the edges go forward and cross each other as little as possible. */
export function layoutGraph<Node extends GraphItem, Edge extends GraphEdge>(
  nodes: readonly Node[],
  edges: readonly Edge[],
  { direction = 'right', gap = direction === 'down' ? 48 : 36, sideGap = 32 }: LayoutOptions = {},
): GraphLayout<Node, Edge> {
  const graph = new Graph<GraphLabel, NodeLabel, EdgeLabel>({ multigraph: true });
  graph.setGraph({
    rankdir: direction === 'down' ? 'TB' : 'LR',
    ranksep: gap,
    nodesep: sideGap,
    edgesep: 24,
  });
  for (const { id, size = nodeSize } of nodes) graph.setNode(id, { width: size.width, height: size.height });
  const origin = { x: 0, y: 0 };
  const { links } = linksOf(
    nodes.map((node) => ({ ...node, position: origin })),
    edges,
  );
  for (const { id, edge } of links)
    graph.setEdge(
      edge.from,
      edge.to,
      // About 7 pixels for each letter. Each edge needs a label, also without a size.
      edge.label ? { width: edge.label.length * 7 + 16, height: 20, labelpos: 'c' } : { width: 0, height: 0 },
      id,
    );
  layout(graph);
  const routes = new Map(
    links.map(({ id, edge }) => {
      // The first and the last point are on the limits of the two nodes.
      const points = graph.edge(edge.from, edge.to, id).points ?? [];
      return [edge, points.slice(1, -1).map(({ x, y }) => ({ x: Math.round(x), y: Math.round(y) }))] as const;
    }),
  );
  return {
    nodes: nodes.map((node) => {
      const { x = 0, y = 0, width, height } = graph.node(node.id);
      return { ...node, position: { x: Math.round(x - width / 2), y: Math.round(y - height / 2) } };
    }),
    edges: edges.map((edge) => {
      const { via: _, ...rest } = edge;
      // An edge to its own node always goes around the card.
      const via = edge.from === edge.to ? [] : (routes.get(edge) ?? []);
      // Dagre gives one point also to a short edge. It is useful only between two other nodes.
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only the points changed
      return (via.length > 1 ? { ...rest, via } : rest) as Edge & Pick<GraphEdge, 'via'>;
    }),
  };
}
