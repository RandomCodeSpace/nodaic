import type { GraphEdge, GraphNode } from './types.ts';

export interface Link {
  id: string;
  edge: GraphEdge;
  from: number;
  to: number;
  /** The place in the edges that go from the same node to the same node, and how many there are. */
  at: number;
  of: number;
  /** How many connections to itself the source or the target has. A way back goes around them. */
  loops: number;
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
  /** The last edge between two nodes. The key has both of their places. */
  const last = new Map<number, Link>();
  const beside = new Set<number>();
  /** The number of connections from each node to itself. */
  const loops = new Map<number, number>();
  for (const edge of edges) {
    const from = index.get(edge.from);
    const to = index.get(edge.to);
    if (from === undefined || to === undefined) continue;
    let id = edge.id ?? `${edge.from} ${edge.to}`;
    while (used.has(id)) id += '+';
    used.add(id);
    const key = from * nodes.length + to;
    const before = last.get(key);
    const link = { id, edge, from, to, at: before ? before.at + 1 : 0, of: 1, loops: 0 };
    if (before) beside.add(key);
    if (from === to) loops.set(from, link.at + 1);
    last.set(key, link);
    links.push(link);
  }
  if (beside.size > 0)
    for (const link of links) link.of = (last.get(link.from * nodes.length + link.to)?.at ?? 0) + 1;
  if (loops.size > 0)
    for (const link of links)
      if (link.from !== link.to) link.loops = Math.max(loops.get(link.from) ?? 0, loops.get(link.to) ?? 0);
  return { index, links, lines: new Map(links.map(({ id }, at) => [id, at])) };
}
