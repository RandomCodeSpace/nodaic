import type { GraphEdge, GraphNode } from './types.ts';

export interface Link {
  id: string;
  edge: GraphEdge;
  from: number;
  to: number;
}

export interface Links {
  index: ReadonlyMap<string, number>;
  links: readonly Link[];
  /** The place of each edge in `links`. */
  lines: ReadonlyMap<string, number>;
}

/** Gives each edge an id, and leaves out an edge to a node that is not there. */
export function linksOf(nodes: readonly GraphNode[], edges: readonly GraphEdge[]): Links {
  const index = new Map(nodes.map(({ id }, at) => [id, at]));
  const used = new Set<string>();
  const links: Link[] = [];
  for (const edge of edges) {
    const from = index.get(edge.from);
    const to = index.get(edge.to);
    if (from === undefined || to === undefined) continue;
    let id = edge.id ?? `${edge.from} ${edge.to}`;
    while (used.has(id)) id += '+';
    used.add(id);
    links.push({ id, edge, from, to });
  }
  return { index, links, lines: new Map(links.map(({ id }, at) => [id, at])) };
}
