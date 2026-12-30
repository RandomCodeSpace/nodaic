// A flowchart to the side for HTML without a script: it needs the drawing that goes down too, if the CSS can show it.
import { linksOf } from '../data.ts';
import { isVertical } from '../geometry.ts';
import { layoutWith, type KeptOrder } from '../layered.ts';
import { measure, type Measured } from '../picture.tsx';
import { parseFlowchart, readingJob, turnedItems, withPlaces } from './flowchart.ts';
import type { FlowItems, Flowchart } from './flowchart.ts';
import { canTurn, turnBelow } from './plan.ts';

export interface PlacedFlow {
  chart: Flowchart;
  places: Measured;
}

export interface FlowPictures extends PlacedFlow {
  /** The drawing that goes down, and the width of the place below which it shows. */
  turned?: PlacedFlow & { below: number };
}

function place(items: FlowItems, job: ReturnType<typeof readingJob>, kept: KeptOrder): PlacedFlow {
  const { nodes, edges, ...options } = job;
  const chart = withPlaces(items, items.direction, layoutWith(nodes, edges, options, kept));
  const links = linksOf(chart.nodes, chart.edges, chart.groups);
  return { chart, places: measure(chart.nodes, links, chart.groups, chart.direction) };
}

/** The least width of the drawing that goes down: what is in one column now is in one row there. */
function leastWidth({ nodes }: Flowchart, { nodes: next, sideGap }: ReturnType<typeof readingJob>): number {
  const rows = new Map<number, number>();
  for (const [at, { position, size }] of nodes.entries()) {
    const column = Math.round(position.x + (size?.width ?? 0) / 2);
    rows.set(column, (rows.get(column) ?? -sideGap) + sideGap + (next[at]?.size?.width ?? 0));
  }
  return Math.max(0, ...rows.values());
}

/** The same as `readFlowchart`, for a picture in a text. */
export function readForPicture(text: string): FlowPictures {
  const items = parseFlowchart(text);
  const kept: KeptOrder = {};
  const own = place(items, readingJob(items), kept);
  if (isVertical(items.direction) || !canTurn(own.places.bounds, 0)) return own;
  const other = turnedItems(items);
  const job = readingJob(other);
  // Most of the time is for the second layout, so it is only for a drawing that somebody can see.
  if (!canTurn(own.places.bounds, leastWidth(own.chart, job))) return own;
  const turned = place(other, job, kept);
  const below = turnBelow(own.places.bounds, turned.places.bounds);
  return below === undefined ? own : { ...own, turned: { ...turned, below } };
}
