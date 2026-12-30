// How a live flowchart uses its place: its height comes from its content, and its direction from the width.
import { foot, isVertical } from '../geometry.ts';
import { graphSize } from '../picture.tsx';
import type { GraphDirection, GraphSize } from '../types.ts';
import { arrange, type Far } from './arrange.ts';
import type { Flowchart, FlowItems } from './flowchart.ts';

/** With more nodes, a flowchart is a picture. */
export const mostLive = 60;
const lowest = 120;
/** The most room for a live graph, with its buttons, and for a picture, in pixels. The CSS has the second one too. */
export const highest = { live: 560, picture: 480 } as const;
/** Below this size, the other direction can be easier to read. */
const enough = 0.75;

/** How large the complete graph is in this place, never larger than it is. */
const fitOf = ({ width, height }: GraphSize, room: GraphSize): number =>
  Math.min(1, room.width / width, room.height / height);

const roomFor = (width: number, view: keyof typeof highest): GraphSize => ({
  width,
  height: view === 'live' ? highest.live - foot : highest.picture,
});

/** The width of a place, in steps, so that a change of some pixels does not move the graph. */
export const stepped = (width: number): number => Math.max(160, Math.floor(width / 20) * 20);

/** The height of a live graph with its buttons */
export const heightOf = (size: GraphSize, width: number): number =>
  Math.round(
    Math.min(highest.live, Math.max(lowest, size.height * fitOf(size, roomFor(width, 'live')) + foot)),
  );

export const sizeOf = ({ nodes, edges, groups, direction }: Flowchart): GraphSize =>
  graphSize(nodes, edges, groups, direction);

/** Each chart in its other direction, so that a second change of the width costs nothing. */
const others = new WeakMap<FlowItems, Promise<Flowchart>>();

function turned(items: FlowItems, chart: Flowchart, far?: Far): Promise<Flowchart> {
  let other = others.get(items);
  if (!other) {
    const direction: GraphDirection = isVertical(chart.direction) ? 'right' : 'down';
    const { nodes, edges, groups, label, description, hidden } = items;
    other = arrange({ nodes, edges, groups, direction }, far).then((placed) => ({
      label,
      description,
      groups,
      direction,
      nodes: placed.nodes,
      edges: placed.edges.filter(({ id = '' }) => !hidden.has(id)),
    }));
    others.set(items, other);
  }
  return other;
}

/** The direction of the author, or the other one if the graph is much larger in it. */
export async function bestFor(
  items: FlowItems,
  chart: Flowchart,
  width: number,
  view: keyof typeof highest,
  far?: Far,
): Promise<Flowchart> {
  const room = roomFor(width, view);
  const fit = fitOf(sizeOf(chart), room);
  if (fit >= enough) return chart;
  try {
    const other = await turned(items, chart, far);
    return fitOf(sizeOf(other), room) > fit ? other : chart;
  } catch {
    return chart;
  }
}
