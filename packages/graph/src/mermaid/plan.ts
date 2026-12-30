// How a diagram uses its place in a text: it is never larger than normal, never too small to read, and not high.
import type { Room } from '../geometry.ts';
import { complete, leastIn, readable, readableFlow, windowOf } from '../geometry.ts';
import { graphSize } from '../picture.tsx';
import type { GraphSize } from '../types.ts';
import type { Flowchart } from './flowchart.ts';

/** With more nodes, a flowchart is a picture. */
export const mostLive = 60;

/** The most room in a text, in pixels. The large view shows the rest. */
const highest = { flowchart: 320, other: 480 } as const;
/**
 * A flowchart shows complete while its letters have 10 px or more. If it is cut, they are larger. The other kinds always
 * show complete: a chart or a timeline without its end says something wrong.
 */
const least = { flowchart: readableFlow, other: 0 } as const;

export const roomFor = (width: number, isFlowchart: boolean): Room => {
  const kind = isFlowchart ? 'flowchart' : 'other';
  return { width, height: highest[kind], least: least[kind] };
};

/** The width of a place, in steps, so that a change of some pixels does not move the graph. */
export const stepped = (width: number): number => Math.max(160, Math.floor(width / 20) * 20);

export const sizeOf = ({ nodes, edges, groups, direction }: Flowchart): GraphSize =>
  graphSize(nodes, edges, groups, direction);

/** The height of a drawing of this size in this room. */
const heightIn = (size: GraphSize, room: Room): number => windowOf({ x: 0, y: 0, ...size }, room).height;

/** The height of a diagram that is not a flowchart. */
export const heightOf = (size: GraphSize, width: number): number => heightIn(size, roomFor(width, false));

/** In a place of this width or less, a person sees a flowchart complete, without a drag. */
const narrow = 560;
/** There, a flowchart that goes down can be higher. It is still less than the window of a phone. */
const tall = 560;
/** The letters keep 12 px of their 13 px. If not, the other direction is better. */
const good = 12 / 13;

const fitOf = (size: GraphSize, width: number, height: number): number =>
  Math.min(1, width / size.width, height / size.height);

/** `page`: a drawing that is as high as it is. The others have a limit. */
const highestIn = (isPage: boolean): number => (isPage ? Infinity : tall);

/** The direction of the author does not fit in this place, so the page needs the drawing that goes down too. */
export const needsTurn = (own: GraphSize, isDown: boolean, width: number, isPage: boolean): boolean =>
  !isDown && width <= narrow && fitOf(own, width, highestIn(isPage)) < good;

/** The drawing that goes down is better in this place. */
export const isTurnBetter = (
  own: GraphSize,
  turned: GraphSize | null | undefined,
  width: number,
  isPage: boolean,
): boolean =>
  turned !== null &&
  turned !== undefined &&
  needsTurn(own, false, width, isPage) &&
  fitOf(turned, width, highestIn(isPage)) >= Math.max(complete, fitOf(own, width, highestIn(isPage)));

/** The room of a flowchart in a text. In a narrow place it shows complete, if its letters are not too small then. */
export function flowRoom(size: GraphSize, isTurned: boolean, width: number): Room {
  const fit = fitOf(size, width, tall);
  return (isTurned || width <= narrow) && fit >= complete
    ? { width, height: tall, least: fit }
    : roomFor(width, true);
}

/** The height of a flowchart in a place of this width, for the space that the page keeps. */
export function flowHeight(
  own: GraphSize,
  turned: GraphSize | null | undefined,
  width: number,
  isPage: boolean,
): number {
  const isTurned = isTurnBetter(own, turned, stepped(width), isPage);
  const size = isTurned && turned ? turned : own;
  return isPage ? pageHeight(size, width, complete) : heightIn(size, flowRoom(size, isTurned, width));
}

/** The height of a drawing that is as high as it is, and that scrolls to the side if it is much too wide. */
export const pageHeight = (size: GraphSize, width: number, smallest = readable): number =>
  size.height * Math.max(leastIn(size.width, width, smallest), Math.min(1, width / size.width));

/** The space that a phone has for a text. */
const phone = 340;

/** The places where the CSS can change the direction. */
const steps = [560, 520, 480, 440, 400, 360, 320] as const;

const stepOf = (own: GraphSize): number | undefined => steps.find((width) => width <= own.width * good + 1);

/** `turned`: how wide the drawing that goes down is, or its least width before there is one. */
export const canTurn = (own: GraphSize, turned: number): boolean =>
  stepOf(own) !== undefined && turned < own.width && turned * complete <= phone;

/** For HTML without a script: below this width of its place, the drawing that goes down shows. The CSS knows these steps. */
export function turnBelow(own: GraphSize, turned: GraphSize): number | undefined {
  return canTurn(own, turned.width) ? stepOf(own) : undefined;
}
