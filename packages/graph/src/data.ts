import type { GraphEdge, GraphGroup, GraphNode } from './types.ts';

export interface Link {
  id: string;
  edge: GraphEdge;
  /** The place of the node. The groups come after the nodes. */
  from: number;
  to: number;
  /** The place in the edges that go from the same node to the same node, and how many there are. */
  at: number;
  of: number;
  /** How many connections to itself the source or the target has. A way back goes around them. */
  loops: number;
}

export interface Links {
  /** The place of each node. */
  index: ReadonlyMap<string, number>;
  links: readonly Link[];
  /** The place of each edge in `links`. */
  lines: ReadonlyMap<string, number>;
}

/** The groups that have this node or group, from the inside to the outside. */
function around(id: string | undefined, groups: ReadonlyMap<string, GraphGroup>): Set<string> {
  const ids = new Set<string>();
  for (let next = id; next !== undefined && !ids.has(next); next = groups.get(next)?.parent) ids.add(next);
  return ids;
}

/**
 * Gives each edge an id. It leaves out an edge to a node that is not there, and an edge between a group and
 * something inside it, because no line can show that.
 */
export function linksOf(
  nodes: readonly Pick<GraphNode, 'id' | 'group'>[],
  edges: readonly GraphEdge[],
  groups: readonly GraphGroup[] = [],
): Links {
  const index = new Map(nodes.map(({ id }, at) => [id, at]));
  const size = nodes.length + groups.length;
  const byId = new Map(groups.map((group) => [group.id, group]));
  const places = new Map(groups.map(({ id }, at) => [id, nodes.length + at]));
  const placeOf = (id: string): number | undefined => index.get(id) ?? places.get(id);
  const contains = (from: number, to: number, a: string, b: string): boolean =>
    from !== to &&
    ((from >= nodes.length && around(nodes[to]?.group ?? byId.get(b)?.parent, byId).has(a)) ||
      (to >= nodes.length && around(nodes[from]?.group ?? byId.get(a)?.parent, byId).has(b)));
  const used = new Set<string>();
  const links: Link[] = [];
  /** The last edge between two nodes. The key has both of their places. */
  const last = new Map<number, Link>();
  const beside = new Set<number>();
  /** The number of connections from each node to itself. */
  const loops = new Map<number, number>();
  for (const edge of edges) {
    const from = placeOf(edge.from);
    const to = placeOf(edge.to);
    if (from === undefined || to === undefined) continue;
    if (groups.length > 0 && contains(from, to, edge.from, edge.to)) continue;
    let id = edge.id ?? `${edge.from} ${edge.to}`;
    while (used.has(id)) id += '+';
    used.add(id);
    const key = from * size + to;
    const before = last.get(key);
    const link = { id, edge, from, to, at: before ? before.at + 1 : 0, of: 1, loops: 0 };
    if (before) beside.add(key);
    if (from === to) loops.set(from, link.at + 1);
    last.set(key, link);
    links.push(link);
  }
  if (beside.size > 0)
    for (const link of links) link.of = (last.get(link.from * size + link.to)?.at ?? 0) + 1;
  if (loops.size > 0)
    for (const link of links)
      if (link.from !== link.to) link.loops = Math.max(loops.get(link.from) ?? 0, loops.get(link.to) ?? 0);
  return { index, links, lines: new Map(links.map(({ id }, at) => [id, at])) };
}
