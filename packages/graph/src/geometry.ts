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
  /** The two sides of the node, across the flow. */
  near: number;
  far: number;
  /** The centre of the station. */
  stop: Place;
}

function endOf(flow: Flow, { x, y, width, height }: Box): End {
  if (flow === 'right' || flow === 'left') {
    const start = flow === 'right' ? x : -x - width;
    const middle = y + height / 2;
    return { start, end: start + width, middle, near: y, far: y + height, stop: [start + width / 2, middle] };
  }
  const side = flow === 'down' ? x + station / 2 : x + width - station / 2;
  return {
    start: y,
    end: y + height,
    middle: x + width / 2,
    near: x,
    far: x + width,
    stop: [y + height / 2, side],
  };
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

/** A flat S from one place to the next. */
function curve([u1, v1]: Place, [u2, v2]: Place): Part {
  const out = u2 > u1 ? (u2 - u1) / 2 : 60 + (u1 - u2) / 4;
  return ['C', [u1 + out, v1], [u2 - out, v2], [u2, v2]];
}

/** Straight parts and one part of 45 degrees near the target. */
function metro([u1, v1]: Place, [u2, v2]: Place): Place[] {
  const across = v2 - v1;
  const room = u2 - u1;
  if (across === 0 && room > 0) return [[u2, v2]];
  // The line leaves and enters a station straight, if there is space for it.
  const straight = room > 60 ? 30 : 0;
  const cut = Math.max(0, Math.min(Math.abs(across), room - straight * 2));
  const from = u2 - straight - cut;
  const bend: Place[] = [
    [from, v1],
    [from + cut, v1 + Math.sign(across) * cut],
  ];
  if (cut < Math.abs(across)) bend.push([from + cut, v2]);
  return [...bend, [u2, v2]];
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
  const way = to > from ? 1 : -1;
  let last = from;
  for (const [u] of places) {
    if ((u - last) * way <= 0) return [];
    last = u;
  }
  return (to - last) * way > 0 ? places : [];
}

/** The space between a card and a line that goes around it. It is half of the space in a layout. */
const clear = 16;
/** The space between two lines that connect the same nodes. Their labels fit in it. */
const apart = 20;

/**
 * The places of a line that goes back: beside the source, then through the points of the layout, then beside
 * the target. It never goes through a card of its own nodes.
 */
function lanes(a: End, b: End, points: readonly Place[], self: boolean, at: number, loops: number): Place[] {
  const more = at * apart;
  if (self) {
    // Text from right to left has the station at its far side.
    const lane = a.stop[1] > a.middle ? a.far + clear + more : a.near - clear - more;
    return [
      [a.end, lane],
      [a.start, lane],
    ];
  }
  const [first, last] = [points[0], points.at(-1)];
  if (first && last) {
    // There is not much space to the next row, so this lane is close to the one of a loop.
    const wide = loops > 0 ? 10 + (loops - 1) * apart : 0;
    const beside = (end: End, [, v]: Place): number => {
      const before = v < end.middle;
      const space = clear + at * 6 + (before === end.stop[1] <= end.middle ? wide : 0);
      return before ? end.near - space : end.far + space;
    };
    const [out, back] = [beside(a, first), beside(b, last)];
    return [[a.end, out], [a.start, out], ...points, [b.end, back], [b.start, back]];
  }
  let lane = Math.max(a.far, b.far) + clear + more;
  // With space between the two rows, the line goes there.
  if (b.near - a.far >= clear) lane = a.far + Math.min(clear, (b.near - a.far) / 2) + more;
  else if (a.near - b.far >= clear) lane = a.near - Math.min(clear, (a.near - b.far) / 2) - more;
  return [
    [a.end, lane],
    [b.start, lane],
  ];
}

/** The middle of the longest flat part of a way back. */
function flat(places: readonly Place[]): Place {
  let best: Place = places[0] ?? [0, 0];
  let length = -1;
  for (const [index, [u, v]] of places.entries()) {
    const [u0, v0] = places[index - 1] ?? [u, v];
    if (v !== v0 || u0 - u <= length) continue;
    length = u0 - u;
    best = [(u + u0) / 2, v];
  }
  return best;
}

function curveBack(a: End, b: End, places: readonly Place[]): Part[] {
  const turn = 44;
  const [, first] = places[0] ?? a.stop;
  const [, last] = places.at(-1) ?? b.stop;
  const parts: Part[] = [
    ['M', [a.end, a.middle]],
    ['C', [a.end + turn, a.middle], [a.end + turn, first], [a.end, first]],
  ];
  for (const [index, [u, v]] of places.slice(1).entries()) {
    const [u0, v0] = places[index] ?? [u, v];
    const half = (u0 + u) / 2;
    parts.push(v === v0 ? ['L', [u, v]] : ['C', [half, v0], [half, v], [u, v]]);
  }
  parts.push(['C', [b.start - turn, last], [b.start - turn, b.middle], [b.start, b.middle]]);
  return parts;
}

function metroBack(a: End, b: End, places: readonly Place[]): Place[] {
  const [from, to] = [a.stop, b.stop];
  const [, first] = places[0] ?? from;
  const [, last] = places.at(-1) ?? to;
  const [right, left] = [a.end + 18, b.start - 18];
  // The corners have 45 degrees too.
  const c1 = Math.min(12, Math.abs(first - from[1]) / 2);
  const c2 = Math.min(12, Math.abs(to[1] - last) / 2);
  const s1 = Math.sign(first - from[1]);
  const s2 = Math.sign(to[1] - last);
  const line: Place[] = [
    from,
    [right - c1, from[1]],
    [right, from[1] + s1 * c1],
    [right, first - s1 * c1],
    [right - c1, first],
  ];
  for (const [index, place] of places.slice(1).entries()) {
    const [u0, v0] = places[index] ?? place;
    for (const [u, v] of metro([-u0, v0], [-place[0], place[1]])) line.push([-u, v]);
  }
  line.push([left + c2, last], [left, last + s2 * c2], [left, to[1] - s2 * c2], [left + c2, to[1]], to);
  return line;
}

/**
 * One of several lines forward between the same stations. Each line has the same form, but moved to the side,
 * so that the lines are parallel in their bends too.
 */
function metroBeside(from: Place, to: Place, shift: number, widest: number): Place[] {
  const room = to[0] - from[0];
  const side = Math.sign(to[1] - from[1]);
  // The part across the flow needs a different place forward for each line.
  const forward = room - (18 + widest * 2) * 2 >= 10 ? -side * shift : 0;
  const out = 18 + widest + (forward === 0 ? 0 : widest);
  if (room - out * 2 < 10) return [from, ...metro(from, to)];
  const start: Place = [from[0] + out + forward, from[1] + shift];
  const end: Place = [to[0] - out + forward, to[1] + shift];
  const size = Math.abs(shift);
  return [from, [start[0] - size, from[1]], start, ...metro(start, end), [end[0] + size, to[1]], to];
}

export type EdgeForm = 'curve' | 'metro';
export type EdgeShapes = Record<EdgeForm, Shape>;

export interface Way {
  arrow?: 'end' | 'both' | undefined;
  via?: readonly GraphPoint[] | undefined;
  /** The place of this line in the lines that connect the same nodes, and how many there are. */
  at?: number;
  of?: number;
  /** The connections of these nodes to themselves. A way back goes around them. */
  loops?: number;
}

interface Route {
  parts: Part[];
  middle: Place;
  /** The two places where an arrow can be. */
  from: Place;
  to: Place;
}

function toParts(places: readonly Place[]): Part[] {
  return places.map((place, index): Part => [index === 0 ? 'M' : 'L', place]);
}

function route(
  form: EdgeForm,
  flow: Flow,
  source: Box,
  target: Box,
  { via = [], at = 0, of = 1, loops = 0 }: Way,
): Route {
  const a = endOf(flow, source);
  const b = endOf(flow, target);
  const stops = via.map((stop) => placeOf(flow, stop));
  const self = source === target;
  const isCurve = form === 'curve';
  const edge = station / 2 + 2;
  const from: Place = isCurve ? [a.end, a.middle] : a.stop;
  const to: Place = isCurve ? [b.start, b.middle] : b.stop;
  const tips = {
    from: [from[0] + (isCurve ? 4.5 : edge), from[1]] as const,
    to: [to[0] - (isCurve ? 4.5 : edge), to[1]] as const,
  };

  if (self || b.stop[0] <= a.stop[0]) {
    const places = lanes(a, b, self ? [] : between(a.start, b.end, stops), self, at, loops);
    const parts = isCurve ? curveBack(a, b, places) : toParts(metroBack(a, b, places));
    return { ...tips, parts, middle: flat(places) };
  }

  const points = between(a.end, b.start, stops);
  const shift = points.length > 0 ? 0 : (at - (of - 1) / 2) * apart;
  if (!isCurve) {
    const places: Place[] = [a.stop];
    if (points.length > 0)
      for (const [index, stop] of [...points, b.stop].entries())
        places.push(...metro([a.stop, ...points][index] ?? a.stop, stop));
    else if (of > 1) places.splice(0, 1, ...metroBeside(a.stop, b.stop, shift, ((of - 1) / 2) * apart));
    else places.push(...metro(a.stop, b.stop));
    return { ...tips, parts: toParts(places), middle: longest(places) };
  }
  const bow: readonly Place[] =
    shift !== 0 && to[0] > from[0] ? [[(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + shift]] : points;
  const all = [from, ...bow, to];
  const half = Math.floor((all.length - 1) / 2);
  const [near = from, next = to] = [all[half], all[half + 1]];
  return {
    ...tips,
    parts: [['M', from], ...all.slice(1).map((stop, index) => curve(all[index] ?? from, stop))],
    middle: shift !== 0 && bow[0] ? bow[0] : [(near[0] + next[0]) / 2, (near[1] + next[1]) / 2],
  };
}

export function edgeShape(form: EdgeForm, flow: Flow, source: Box, target: Box, way: Way = {}): Shape {
  const { parts, middle, from, to } = route(form, flow, source, target, way);
  const point = (place: Place): GraphPoint => {
    const [x, y] = screen[flow](place);
    return { x: short(x), y: short(y) };
  };
  const [a, b] = [endOf(flow, source), endOf(flow, target)];
  return {
    line: draw(flow, parts),
    arrows: arrows(flow, way.arrow, from, to, form === 'curve' ? 8 : 16),
    middle: point(middle),
    ends: [point([a.end, a.middle]), point([b.start, b.middle])],
  };
}

/** Both forms of a connection. The CSS of the look shows one of them. */
export function edgeShapes(flow: Flow, source: Box, target: Box, way?: Way): EdgeShapes {
  return {
    curve: edgeShape('curve', flow, source, target, way),
    metro: edgeShape('metro', flow, source, target, way),
  };
}

/** True if a line from the first to the second node goes forward. This is for each edge of a large graph. */
export function isAhead(flow: Flow, a: Box, b: Box): boolean {
  if (flow === 'right' || flow === 'left') {
    const way = b.x + b.width / 2 - a.x - a.width / 2;
    return flow === 'right' ? way > 0 : way < 0;
  }
  return b.y + b.height / 2 > a.y + a.height / 2;
}

/** The space of a line that can go outside of its two nodes. Most lines stay between them. */
export function reachOf(flow: Flow, source: Box, target: Box, way: Way): Box | undefined {
  if (!way.via?.length && isAhead(flow, source, target)) {
    const { of = 1 } = way;
    if (of === 1) return undefined;
    // Lines beside each other: from centre to centre, and the space of all of them.
    const wide = ((of - 1) / 2) * apart;
    const [x1, x2] = [source.x + source.width / 2, target.x + target.width / 2];
    const [y1, y2] = [source.y + source.height / 2, target.y + target.height / 2];
    return {
      x: Math.min(x1, x2) - wide,
      y: Math.min(y1, y2) - wide,
      width: Math.abs(x2 - x1) + wide * 2,
      height: Math.abs(y2 - y1) + wide * 2,
    };
  }
  const places = (['curve', 'metro'] as const).flatMap((form) =>
    route(form, flow, source, target, way).parts.flatMap(([, ...rest]) => rest.map(screen[flow])),
  );
  const [x, y] = [Math.min(...places.map(([left]) => left)), Math.min(...places.map(([, top]) => top))];
  return {
    x,
    y,
    width: Math.max(...places.map(([left]) => left)) - x,
    height: Math.max(...places.map(([, top]) => top)) - y,
  };
}
