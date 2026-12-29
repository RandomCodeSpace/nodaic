import type { GraphEdge, GraphNode } from './types.ts';

export interface Link {
  id: string;
  edge: GraphEdge;
  from: number;
  to: number;
  /** The place in the edges that go from the same node to the same node, and how many there are. */
  at: number;
  of: number;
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
  const same = new Map<string, Link[]>();
  for (const edge of edges) {
    const from = index.get(edge.from);
    const to = index.get(edge.to);
    if (from === undefined || to === undefined) continue;
    let id = edge.id ?? `${edge.from} ${edge.to}`;
    while (used.has(id)) id += '+';
    used.add(id);
    const key = `${String(from)} ${String(to)}`;
    const beside = same.get(key) ?? [];
    const link = { id, edge, from, to, at: beside.length, of: 1 };
    beside.push(link);
    same.set(key, beside);
    links.push(link);
  }
  for (const beside of same.values())
    if (beside.length > 1) for (const link of beside) link.of = beside.length;
  return { index, links, lines: new Map(links.map(({ id }, at) => [id, at])) };
}
