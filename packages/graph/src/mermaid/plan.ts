// How a diagram uses its place in a text: it is never larger than normal, never too small to read, and not high.
import type { Room } from '../geometry.ts';
import { windowOf } from '../geometry.ts';
import { graphSize } from '../picture.tsx';
import type { GraphSize } from '../types.ts';
import type { Flowchart } from './flowchart.ts';

/** With more nodes, a flowchart is a picture. */
export const mostLive = 60;

/** The most room in a text, in pixels. The large view shows the rest. */
const highest = { flowchart: 320, other: 480 } as const;
/**
 * The letters of a flowchart have 13 px, so none of them has less than 9 px. The other kinds always show complete: a
 * chart or a timeline without its end says something wrong.
 */
const least = { flowchart: 0.7, other: 0 } as const;

export const roomFor = (width: number, isFlowchart: boolean): Room => {
  const kind = isFlowchart ? 'flowchart' : 'other';
  return { width, height: highest[kind], least: least[kind] };
};

/** The width of a place, in steps, so that a change of some pixels does not move the graph. */
export const stepped = (width: number): number => Math.max(160, Math.floor(width / 20) * 20);

export const sizeOf = ({ nodes, edges, groups, direction }: Flowchart): GraphSize =>
  graphSize(nodes, edges, groups, direction);

/** The height of a drawing of this size in this width. */
export const heightOf = (size: GraphSize, width: number, isFlowchart: boolean): number =>
  windowOf({ x: 0, y: 0, ...size }, roomFor(width, isFlowchart)).height;
