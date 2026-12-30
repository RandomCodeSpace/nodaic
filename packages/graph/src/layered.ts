import { Graph, layout, type EdgeLabel, type GraphLabel, type NodeLabel } from '@dagrejs/dagre';
import { directionOf, type EndOf, type NodesOf } from './closed.ts';
import { linksOf, type Link } from './data.ts';
import { isVertical, panelsOf, titleSize, type Box } from './geometry.ts';
import { alignNodes, straighten, type LongWay } from './straighten.ts';
import { labelSize, lineHeight, nodeSize, sizeOf, textWidth } from './text.ts';
import type { GraphLayout, LayoutOptions } from './layout.ts';
import type { GraphDirection, GraphEdge, GraphGroup, GraphItem, GraphPoint, GraphSize } from './types.ts';

/**
 * The order of the nodes in their steps. It is a large part of the work, and it does not depend on the direction or on
 * the sizes. So a second layout of the same graph can take it from the first one.
 */
export interface KeptOrder {
  places?: readonly (number | undefined)[];
}

const round = ({ x, y }: GraphPoint): GraphPoint => ({ x: Math.round(x), y: Math.round(y) });

const ranks = { right: 'LR', left: 'RL', down: 'TB', up: 'BT' } as const;

/** What `layoutGraph` does. `kept` has the order from a different layout of these nodes and edges, or gets it from this one. */
export function layoutWith<
  const Node extends GraphItem,
  const Edge extends GraphEdge,
  const Group extends GraphGroup = never,
>(
  nodes: NodesOf<Node, Group>,
  edges: readonly (Edge & GraphEdge<NoInfer<EndOf<Node, Group>>>)[],
  { direction: wanted, groups = [], gap, sideGap = 32 }: LayoutOptions<Group>,
  kept: KeptOrder,
): GraphLayout<Node, Edge, Group> {
  const direction = directionOf(wanted);
  const graph = new Graph<GraphLabel, NodeLabel, EdgeLabel>({
    multigraph: true,
    compound: groups.length > 0,
  });
  graph.setGraph({
    rankdir: ranks[direction],
    ranksep: gap ?? (isVertical(direction) ? 48 : 36),
    nodesep: sideGap,
    edgesep: 24,
  });
  const sizes = nodes.map(sizeOf);
  for (const [at, { id }] of nodes.entries()) graph.setNode(id, { width: 0, height: 0, ...sizes[at] });
  const { links } = linksOf(nodes, edges, groups);
  const ends = groups.length > 0 ? setGroups(graph, nodes, edges, groups) : undefined;
  for (const { id, edge } of links) {
    const label = edge.label ? labelSize(edge.label) : { width: 0, height: 0 };
    const minlen = Math.max(1, Math.round(edge.length ?? 1));
    const from = ends?.get(edge.from)?.last ?? [edge.from];
    const to = ends?.get(edge.to)?.first ?? [edge.to];
    // Dagre has no edges to a group. The edge goes from the last nodes of a group, or to its first nodes.
    for (const [at, source] of from.entries())
      for (const [other, target] of to.entries())
        graph.setEdge(
          source,
          target,
          at + other === 0 ? { ...label, labelpos: 'c', minlen } : { width: 0, height: 0, minlen },
          at + other === 0 ? id : `${id} ${String(at)} ${String(other)}`,
        );
  }
  layout(graph, {
    // The graph here has more nodes than ours, always in the same sequence.
    customOrder: (inner, order) => {
      const all = inner.nodes();
      if (kept.places?.length === all.length)
        for (const [at, id] of all.entries()) inner.node(id).order = kept.places[at];
      else {
        order(inner);
        kept.places = all.map((id) => inner.node(id).order);
      }
    },
  });

  const middles = nodes.map(({ id }) => {
    const { x = 0, y = 0 } = graph.node(id);
    return { x, y };
  });
  alignNodes(middles, sizes, links, direction);
  const isBackward = (a: GraphPoint | undefined, b: GraphPoint | undefined): boolean => {
    if (!a || !b) return false;
    const more = isVertical(direction) ? b.y - a.y : b.x - a.x;
    return direction === 'up' || direction === 'left' ? more > 0 : more < 0;
  };
  const routes = new Map<GraphEdge, Route | null>(
    links.map(({ id, edge, from, to }) => {
      // An edge to its own node always goes around the card, and an edge to a panel ends at the panel.
      if (edge.from === edge.to || ends?.has(edge.from) || ends?.has(edge.to)) return [edge, null] as const;
      const { points = [], x, y } = graph.edge(edge.from, edge.to, id);
      // The first and the last point are on the limits of the two nodes.
      const via = points.slice(1, -1).map((point) => ({ x: point.x, y: point.y }));
      // The same object as in `via`, so that both move together.
      const labelAt = edge.label ? via.find((point) => point.x === x && point.y === y) : undefined;
      // Dagre gives one point also to a short edge. It is useful only between two other nodes, for a label, or for a way
      // back: it goes beside its two nodes.
      const isBack = isBackward(middles[from], middles[to]) && via.length > 0;
      return [edge, via.length > 1 || labelAt || isBack ? { via, labelAt } : null] as const;
    }),
  );
  if (groups.length > 0) {
    const points = [...routes.values()].flatMap((route) => route?.via ?? []);
    makeSpace(nodes, sizes, groups, middles, points);
  }
  straightenRoutes(direction, { nodes, groups, links, middles, sizes, routes });
  if (!isVertical(direction)) aroundNames(direction, links, middles, sizes, routes);

  return {
    nodes: nodes.map((node, at) => {
      const { x, y } = middles[at] ?? { x: 0, y: 0 };
      const { width, height } = sizes[at] ?? { width: 0, height: 0 };
      const position = round({ x: x - width / 2, y: y - height / 2 });
      // Most nodes have the normal size. Then the data stays short.
      return width === 142 && height === 56
        ? { ...node, position }
        : { ...node, position, size: { width, height } };
    }),
    edges: edges.map((edge) => {
      const { via: _, labelAt: __, ...rest } = edge;
      const route = routes.get(edge);
      const way = route && {
        via: route.via.map(round),
        ...(route.labelAt && { labelAt: round(route.labelAt) }),
      };
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only the points changed
      return { ...rest, ...way } as Edge & Pick<GraphEdge, 'via' | 'labelAt'>;
    }),
    ...(groups.length > 0 && { groups }),
  };
}

/** What `straighten` needs from a layout. */
function straightenRoutes(
  direction: GraphDirection,
  {
    nodes,
    groups,
    links,
    middles,
    sizes,
    routes,
  }: {
    nodes: readonly GraphItem[];
    groups: readonly GraphGroup[];
    links: readonly Link[];
    middles: readonly GraphPoint[];
    sizes: readonly GraphSize[];
    routes: ReadonlyMap<GraphEdge, Route | null>;
  },
): void {
  const boxes = middles.map(({ x, y }, at): Box => {
    const { width, height } = sizes[at] ?? { width: 0, height: 0 };
    return { x: x - width / 2, y: y - height / 2, width, height };
  });
  const ways = links.flatMap(({ edge, from, to }): LongWay[] => {
    const [route, start, end] = [routes.get(edge), boxes[from], boxes[to]];
    if (!route || !start || !end || route.via.length === 0) return [];
    const { via, labelAt } = route;
    return [
      {
        from: start,
        to: end,
        via,
        label: edge.label && labelAt ? { at: labelAt, ...labelSize(edge.label) } : undefined,
      },
    ];
  });
  if (ways.length === 0) return;
  // No line goes through the title of a panel. The other long lines have their own space.
  const titles = panelsOf(groups, nodes, boxes).map(({ x, y, title }): Box => ({
    x,
    y,
    width: 24 + Math.max(...title.map((line) => textWidth(line, titleSize, true))),
    height: title.length * lineHeight + 6,
  }));
  const all = links.flatMap(({ from, to }): [Box, Box][] => {
    const [start, end] = [boxes[from], boxes[to]];
    return start && end && start !== end ? [[start, end]] : [];
  });
  straighten(ways, [...boxes, ...titles], all, direction);
}

interface Route {
  via: { x: number; y: number }[];
  labelAt?: GraphPoint | undefined;
}

/**
 * The name of a station is above it, and a line of the metro map has its bend in front of its target. With a
 * wide name in the same column, the line bends before the column, so that it does not go through that name.
 */
function aroundNames(
  direction: GraphDirection,
  links: readonly Link[],
  middles: readonly GraphPoint[],
  sizes: readonly GraphSize[],
  routes: Map<GraphEdge, Route | null>,
): void {
  const columns = new Map<number, number>();
  for (const [at, { x }] of middles.entries()) {
    const key = Math.round(x);
    columns.set(key, Math.max(columns.get(key) ?? 0, sizes[at]?.width ?? 0));
  }
  const way = direction === 'left' ? -1 : 1;
  for (const { edge, from, to } of links) {
    const [a, b] = [middles[from], middles[to]];
    const route = routes.get(edge);
    // An edge to a group ends at its panel.
    if (!a || !b || (b.x - a.x) * way <= 0) continue;
    const via = [...(route?.via ?? [])];
    const wide = ({ x }: GraphPoint): number => {
      const width = columns.get(Math.round(x)) ?? 0;
      return width > nodeSize.width ? (width / 2 + 2) * way : 0;
    };
    const [out, into] = [wide(a), wide(b)];
    if (out !== 0 && (via[0] ?? b).y !== a.y) via.unshift({ x: a.x + out, y: a.y });
    if (into !== 0 && (via.at(-1) ?? a).y !== b.y) via.push({ x: b.x - into, y: b.y });
    if (via.length > (route?.via.length ?? 0)) routes.set(edge, { ...route, via });
  }
}

interface GroupEnds {
  first: string[];
  last: string[];
}

/** Tells dagre about the groups, and finds the first and the last nodes of each one. */
function setGroups(
  graph: Graph<GraphLabel, NodeLabel, EdgeLabel>,
  nodes: readonly GraphItem[],
  edges: readonly GraphEdge[],
  groups: readonly GraphGroup[],
): Map<string, GroupEnds> {
  const byId = new Map(groups.map((group) => [group.id, group]));
  const members = new Map<string, Set<string>>();
  for (const { id, group } of nodes) {
    const seen = new Set<string>();
    for (let up = byId.get(group ?? ''); up && !seen.has(up.id); up = byId.get(up.parent ?? '')) {
      seen.add(up.id);
      members.set(up.id, (members.get(up.id) ?? new Set()).add(id));
    }
  }
  // A group without a node is not in the picture. Two groups cannot be in each other.
  for (const { id, parent } of groups) {
    if (!members.has(id)) continue;
    graph.setNode(id, { width: 0, height: 0 });
    let up = byId.get(parent ?? '');
    for (let step = 0; up && up.id !== id && step < groups.length; step++) up = byId.get(up.parent ?? '');
    if (parent !== undefined && !up && members.has(parent)) {
      graph.setNode(parent, { width: 0, height: 0 });
      graph.setParent(id, parent);
    }
  }
  for (const { id, group } of nodes)
    if (group !== undefined && members.has(group)) graph.setParent(id, group);
  return new Map(
    [...members].map(([id, inside]) => {
      const within = edges.filter(({ from, to }) => from !== to && inside.has(from) && inside.has(to));
      const targets = new Set(within.map(({ to }) => to));
      const sources = new Set(within.map(({ from }) => from));
      const some = (list: string[]): string[] => (list.length > 0 ? list : [...inside]).slice(0, 8);
      return [
        id,
        {
          first: some([...inside].filter((node) => !targets.has(node))),
          last: some([...inside].filter((node) => !sources.has(node))),
        },
      ];
    }),
  );
}

/**
 * Dagre does not know the title of a panel. Where a panel has no space above it, everything from its first
 * node on moves down. The order stays, so nothing can come together.
 */
function makeSpace(
  nodes: readonly GraphItem[],
  sizes: readonly GraphSize[],
  groups: readonly GraphGroup[],
  middles: { x: number; y: number }[],
  points: { x: number; y: number }[],
): void {
  const space = 12;
  const boxes = (): Box[] =>
    middles.map(({ x, y }, at) => {
      const { width, height } = sizes[at] ?? { width: 0, height: 0 };
      return { x: x - width / 2, y: y - height / 2, width, height };
    });
  const byId = new Map(groups.map((group) => [group.id, group]));
  const isIn = (id: string | undefined, group: string): boolean => {
    const seen = new Set<string>();
    for (let up = id; up !== undefined && !seen.has(up); up = byId.get(up)?.parent) {
      if (up === group) return true;
      seen.add(up);
    }
    return false;
  };
  for (let pass = 0; pass < groups.length * 3; pass++) {
    const all = boxes();
    const panels = panelsOf(groups, nodes, all);
    let moved = false;
    for (const panel of panels) {
      const own = middles.filter((_, at) => isIn(nodes[at]?.group, panel.id));
      const first = Math.min(...own.map(({ y }) => y));
      const others = [
        ...all.filter((_, at) => !isIn(nodes[at]?.group, panel.id)),
        ...panels.filter(({ id }) => !isIn(id, panel.id) && !isIn(panel.id, id)),
      ];
      const above = others.filter(
        (box) =>
          box.x < panel.x + panel.width &&
          box.x + box.width > panel.x &&
          box.y + box.height / 2 < first &&
          box.y + box.height + space > panel.y,
      );
      if (above.length === 0) continue;
      const more = Math.max(...above.map((box) => box.y + box.height)) + space - panel.y;
      // What is on the line of the last box above must stay there.
      const limit = Math.max(...above.map((box) => box.y + box.height / 2));
      for (const point of [...middles, ...points]) if (point.y > limit) point.y += more;
      moved = true;
      break;
    }
    if (!moved) return;
  }
}
