import type { GraphDirection, GraphNode, GraphPoint, GraphSize } from './types.ts';

/** The numbers of the design. They are in pixels, because the positions of the nodes are too. */
export const nodeSize: GraphSize = { width: 142, height: 56 };
export const station = 26;
/** Empty space around the complete graph. */
export const padding = 24;
/** The space for the zoom buttons below the graph. It is also in the CSS. */
export const foot = 44;
/** The first view is not smaller than this, so that the user can read it. */
export const readable = 0.7;

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function boxOf({ position, size = nodeSize }: GraphNode): Box {
  return { x: position.x, y: position.y, width: size.width, height: size.height };
}

export function boundsOf(boxes: Iterable<Box>): Box {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { x, y, width, height } of boxes) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x + width);
    bottom = Math.max(bottom, y + height);
  }
  if (left > right) return { x: 0, y: 0, width: padding * 2, height: padding * 2 };
  return {
    x: left - padding,
    y: top - padding,
    width: right - left + padding * 2,
    height: bottom - top + padding * 2,
  };
}

export interface View {
  x: number;
  y: number;
  k: number;
}

/** Shows the complete graph. `least` is the smallest zoom. Then the graph starts at its first node. */
export function fitView(bounds: Box, space: GraphSize, rtl: boolean, least: number): View {
  const width = Math.max(space.width, bounds.width * least);
  const height = Math.max(space.height, bounds.height * least);
  const k = Math.min(1, width / bounds.width, height / bounds.height);
  const start = (width - bounds.width * k) / 2;
  return {
    k,
    x: (rtl ? space.width - start - bounds.width * k : start) - bounds.x * k,
    y: (height - bounds.height * k) / 2 - bounds.y * k,
  };
}

/** The direction on the screen. `left` is `right` in a text from right to left. */
export type Flow = 'right' | 'left' | 'down' | 'down-rtl';

export function flowOf(direction: GraphDirection, rtl: boolean): Flow {
  if (direction === 'down') return rtl ? 'down-rtl' : 'down';
  return rtl ? 'left' : 'right';
}

/** A point as [forward, across]. All shapes are written one time, for all directions. */
type Place = readonly [number, number];

const screen: Record<Flow, (place: Place) => Place> = {
  right: ([u, v]) => [u, v],
  left: ([u, v]) => [-u, v],
  down: ([u, v]) => [v, u],
  'down-rtl': ([u, v]) => [v, u],
};

export function placeOf(flow: Flow, { x, y }: GraphPoint): Place {
  if (flow === 'right') return [x, y];
  return flow === 'left' ? [-x, y] : [y, x];
}

interface End {
  start: number;
  end: number;
  middle: number;
  /** The centre of the station. */
  stop: Place;
}

function endOf(flow: Flow, { x, y, width, height }: Box): End {
  if (flow === 'right' || flow === 'left') {
    const start = flow === 'right' ? x : -x - width;
    const middle = y + height / 2;
    return { start, end: start + width, middle, stop: [start + width / 2, middle] };
  }
  const side = flow === 'down' ? x + station / 2 : x + width - station / 2;
  return { start: y, end: y + height, middle: x + width / 2, stop: [y + height / 2, side] };
}

export interface Shape {
  /** The `d` attribute of the line. */
  line: string;
  arrows?: string | undefined;
  /** The middle of the line, for the label. */
  middle: GraphPoint;
  ends: readonly [GraphPoint, GraphPoint];
}

const short = (value: number): number => Math.round(value * 10) / 10;

function draw(flow: Flow, parts: readonly (readonly [string, ...Place[]])[]): string {
  return parts
    .map(
      ([command, ...places]) =>
        command +
        places
          .map((place) =>
            screen[flow](place)
              .map((value) => String(short(value)))
              .join(' '),
          )
          .join(' '),
    )
    .join('');
}

type Part = readonly [string, ...Place[]];

/** A flat S from one place to the next. A way back makes a loop outside of both nodes. */
function curve([u1, v1]: Place, [u2, v2]: Place): Part {
  const out = u2 > u1 ? (u2 - u1) / 2 : 60 + (u1 - u2) / 4;
  return ['C', [u1 + out, v1], [u2 - out, v2], [u2, v2]];
}

/** Straight parts and one part of 45 degrees near the target. */
function metro([u1, v1]: Place, [u2, v2]: Place): Place[] {
  const across = v2 - v1;
  const room = u2 - u1;
  if (across === 0 && room > 0) return [[u2, v2]];
  if (room > 0) {
    // The line leaves and enters a station straight, if there is space for it.
    const straight = room > 60 ? 30 : 0;
    const cut = Math.min(Math.abs(across), room - straight * 2);
    const from = u2 - straight - cut;
    const bend: Place[] = [
      [from, v1],
      [from + cut, v1 + Math.sign(across) * cut],
    ];
    if (cut < Math.abs(across)) bend.push([from + cut, v2]);
    return [...bend, [u2, v2]];
  }
  // A way back: out, across between or below the rows, and in again, with small corners of 45 degrees.
  const c = 12;
  const lane = Math.abs(across) < 96 ? Math.max(v1, v2) + 48 : (v1 + v2) / 2;
  const first = Math.sign(lane - v1);
  const second = Math.sign(v2 - lane);
  return [
    [u1 + 30 - c, v1],
    [u1 + 30, v1 + first * c],
    [u1 + 30, lane - first * c],
    [u1 + 30 - c, lane],
    [u2 - 30 + c, lane],
    [u2 - 30, lane + second * c],
    [u2 - 30, v2 - second * c],
    [u2 - 30 + c, v2],
    [u2, v2],
  ];
}

/**
 * A place on the longest part. Lines from one node are together until their bend near the target, so a label
 * is nearer to the bend.
 */
function longest(places: readonly Place[]): Place {
  let best: Place = places[0] ?? [0, 0];
  let length = -1;
  for (const [index, [u, v]] of places.entries()) {
    const [u0, v0] = places[index - 1] ?? [u, v];
    const size = Math.hypot(u - u0, v - v0);
    if (size > length) {
      length = size;
      const part = index === 1 && places.length > 2 ? 0.7 : 0.5;
      best = [u0 + (u - u0) * part, v0 + (v - v0) * part];
    }
  }
  return best;
}

function arrows(
  flow: Flow,
  kind: 'end' | 'both' | undefined,
  from: Place,
  to: Place,
  length: number,
): string | undefined {
  if (!kind) return undefined;
  const head = ([u, v]: Place, way: 1 | -1): Part[] => [
    ['M', [u, v]],
    ['L', [u - way * length, v - length * 0.5]],
    ['L', [u - way * length, v + length * 0.5]],
    ['Z'],
  ];
  return draw(flow, [...head(to, 1), ...(kind === 'both' ? head(from, -1) : [])]);
}

/** Points that a node left behind when the user moved it do not help. */
function between(from: number, to: number, places: readonly Place[]): readonly Place[] {
  let last = from;
  for (const [u] of places) {
    if (u <= last) return [];
    last = u;
  }
  return last < to ? places : [];
}

export type EdgeForm = 'curve' | 'metro';
export type EdgeShapes = Record<EdgeForm, Shape>;

export function edgeShape(
  form: EdgeForm,
  flow: Flow,
  source: Box,
  target: Box,
  arrow?: 'end' | 'both',
  via: readonly GraphPoint[] = [],
): Shape {
  const a = endOf(flow, source);
  const b = endOf(flow, target);
  const point = (place: Place): GraphPoint => {
    const [x, y] = screen[flow](place);
    return { x: short(x), y: short(y) };
  };
  const points = between(
    a.end,
    b.start,
    via.map((stop) => placeOf(flow, stop)),
  );

  if (form === 'curve') {
    const from: Place = [a.end, a.middle];
    const to: Place = [b.start, b.middle];
    const stops = [from, ...points, to];
    const middle = Math.floor((stops.length - 1) / 2);
    const [near = from, next = to] = [stops[middle], stops[middle + 1]];
    return {
      line: draw(flow, [
        ['M', from],
        ...stops.slice(1).map((stop, index) => curve(stops[index] ?? from, stop)),
      ]),
      arrows: arrows(flow, arrow, [from[0] + 4.5, from[1]], [to[0] - 4.5, to[1]], 8),
      middle: point([(near[0] + next[0]) / 2, (near[1] + next[1]) / 2]),
      ends: [point(from), point(to)],
    };
  }

  const stations = [a.stop, ...points, b.stop];
  const places: Place[] = [a.stop];
  for (const [index, stop] of stations.slice(1).entries())
    places.push(...metro(stations[index] ?? a.stop, stop));
  const edge = station / 2 + 2;
  return {
    line: draw(
      flow,
      places.map((place, index): Part => [index === 0 ? 'M' : 'L', place]),
    ),
    arrows: arrows(flow, arrow, [a.stop[0] + edge, a.stop[1]], [b.stop[0] - edge, b.stop[1]], 16),
    middle: point(longest(places)),
    ends: [point(a.stop), point(b.stop)],
  };
}

/** Both forms of a connection. The CSS of the look shows one of them. */
export function edgeShapes(
  ...rest: Parameters<typeof edgeShape> extends [unknown, ...infer Rest] ? Rest : never
): EdgeShapes {
  return { curve: edgeShape('curve', ...rest), metro: edgeShape('metro', ...rest) };
}
