import type { Tone } from '@nodaic/ui';
import { toneOf } from './closed.ts';
import { labelSize, lineHeight, nodeSize, wrap } from './text.ts';
import type { GraphDirection, GraphGroup, GraphNode, GraphPoint, GraphSize } from './types.ts';

/** The numbers of the design. They are in pixels, because the positions of the nodes are too. */
export const station = 26;
/** Empty space around the complete graph. */
export const padding = 24;
/** The space for the zoom buttons below the graph. It is also in the CSS. */
export const foot = 44;
export const minZoom = 0.02;
/** The first view is not smaller than this, so that the user can read it. */
export const readable = 0.7;

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
  /** The panel of a group. A line ends at its limit, and not in a station. */
  panel?: true;
}

export function boxOf({ position, size = nodeSize }: GraphNode): Box {
  return { x: position.x, y: position.y, width: size.width, height: size.height };
}

export function boundsOf(boxes: Iterable<Box>, space = padding): Box {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { x, y, width, height } of boxes) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x + width);
    bottom = Math.max(bottom, y + height);
  }
  if (left > right) return { x: 0, y: 0, width: space * 2, height: space * 2 };
  return {
    x: left - space,
    y: top - space,
    width: right - left + space * 2,
    height: bottom - top + space * 2,
  };
}

export interface View {
  x: number;
  y: number;
  k: number;
}

/**
 * Shows the complete graph. `least` is the smallest zoom. Then the graph starts at its first node, and `first` is the
 * middle of that node: it is in the view also if it is not at an edge.
 */
export function fitView(
  bounds: Box,
  space: GraphSize,
  rtl: boolean,
  least: number,
  first?: GraphPoint,
): View {
  const fit = Math.min(space.width / bounds.width, space.height / bounds.height);
  // A graph that is only a little too large shows complete. That is better than a last node that is cut.
  const k = Math.min(1, fit >= least * nearly ? fit : least);
  const place = (room: number, size: number, middle: number | undefined, end: boolean): number => {
    const free = room - size * k;
    if (free >= 0) return free / 2;
    if (middle !== undefined) return Math.min(0, Math.max(free, room / 2 - middle * k));
    return end ? free : 0;
  };
  return {
    k,
    x: place(space.width, bounds.width, first && first.x - bounds.x, rtl) - bounds.x * k,
    y: place(space.height, bounds.height, first && first.y - bounds.y, false) - bounds.y * k,
  };
}

/** In the order in which the buttons take them. The title of a group is at the start, and the link of React Flow at the end. */
const corners = ['bottom-start', 'top-end', 'top-start', 'bottom-end'] as const;
/** A corner of the place of a graph. `start` is on the right in a text from right to left. */
export type Corner = (typeof corners)[number];

/** The size of some buttons in a corner, in pixels. */
export interface Bar extends GraphSize {
  /** The space to the edges of the graph. */
  inset: number;
  /** The place of the link of React Flow below it. */
  link: number;
  /** In a lower graph, the buttons get no space of their own. */
  least: number;
}

/** The corner where buttons cover the least of the nodes, and how much they cover there. */
export function cornerOf(
  boxes: readonly Box[],
  { x, y, k }: View,
  { width, height }: GraphSize,
  bar: Bar,
  rtl: boolean,
): { corner: Corner; covered: number } {
  /** A button that touches a node looks wrong too. */
  const free = 4;
  let best: { corner: Corner; covered: number } = { corner: corners[0], covered: Infinity };
  for (const corner of corners) {
    const isLeft = corner.endsWith('start') !== rtl;
    const left = (isLeft ? bar.inset : width - bar.inset - bar.width) - free;
    const below = corner === 'bottom-end' ? bar.link : bar.inset;
    const top = (corner.startsWith('top') ? bar.inset : height - below - bar.height) - free;
    let covered = 0;
    for (const box of boxes) {
      const across =
        Math.min(left + bar.width + 2 * free, (box.x + box.width) * k + x) - Math.max(left, box.x * k + x);
      const down =
        Math.min(top + bar.height + 2 * free, (box.y + box.height) * k + y) - Math.max(top, box.y * k + y);
      if (across > 0 && down > 0) covered += across * down;
    }
    if (covered < best.covered) best = { corner, covered };
  }
  return best;
}

export interface Start {
  view: View;
  /** The buttons cover no node here. Without it, they come only after the person changed the view. */
  corner: Corner | undefined;
}

/** The first view of a live graph in a box of this size. The picture before it has the same one. */
export function firstView(
  bounds: Box,
  boxes: readonly Box[],
  size: GraphSize,
  {
    rtl,
    embedded,
    controls,
    bar,
  }: { rtl: boolean; embedded: boolean; controls: boolean; bar: Bar | undefined },
): Start {
  const [first] = boxes;
  const middle = first && { x: first.x + first.width / 2, y: first.y + first.height / 2 };
  const viewIn = (less: number, least = embedded ? readableFlow : readable): View => {
    const space = { width: size.width, height: Math.max(1, size.height - less) };
    const view = fitView(bounds, space, rtl, least, middle);
    return { ...view, k: Math.max(minZoom, view.k) };
  };
  const startIn = (less: number, least?: number): Start => {
    const view = viewIn(less, least);
    const place = bar && cornerOf(boxes, view, size, bar, rtl);
    return { view, corner: place?.covered === 0 ? place.corner : undefined };
  };
  if (!embedded) return { view: viewIn(controls ? foot : 0), corner: undefined };
  const all = startIn(0);
  if (!bar || all.corner || size.height < bar.least || cutSides(bounds, all.view, size)) return all;
  // No corner is free, so the bar gets a place below the graph, and the graph stays complete. A graph that is cut would go on
  // there, so its bar comes when the person changes the view.
  return startIn(bar.height + 2 * bar.inset, 0);
}

/** Down to this part of the smallest zoom, a graph shows complete. */
export const nearly = 0.85;
/**
 * A flowchart in a text is complete down to this size: 10 px of its letters of 13 px. Nobody reads smaller ones on a phone,
 * so a larger flowchart is cut or scrolls, and the large view shows it.
 */
export const complete = 10 / 13;
/** The size of a flowchart in a text that is cut, as a picture and as a live graph. */
export const readableFlow = complete / nearly;

/**
 * The smallest size of a picture that scrolls. In a column of normal width, a picture that is not much wider shows
 * complete. The CSS has the same two numbers.
 */
export const fitsColumn = (width: number): boolean => width <= 930;
export const leastIn = (width: number, column: number, least = readable): number =>
  column >= 480 && fitsColumn(width) ? 0 : least;

/** The place that a drawing gets. */
export interface Room extends GraphSize {
  /** The drawing is never smaller than this. What has no space then is outside of the window. */
  least: number;
}

export interface Window extends GraphSize {
  viewBox: string;
  k: number;
  /** The sides where the drawing goes on outside of the window, for `data-cut`. */
  cut: string | undefined;
}

/** The sides where a graph goes on outside of its place. The CSS makes them soft. */
export function cutSides(bounds: Box, { x, y, k }: View, { width, height }: GraphSize): string | undefined {
  // The empty space around a graph can be outside.
  const space = padding / 2;
  const sides = [
    (bounds.x + space) * k + x < 0 && 'left',
    (bounds.x + bounds.width - space) * k + x > width && 'right',
    (bounds.y + space) * k + y < 0 && 'top',
    (bounds.y + bounds.height - space) * k + y > height && 'bottom',
  ].filter(Boolean);
  return sides.join(' ') || undefined;
}

/** The part of a drawing that shows in this room, and its size in the page. */
export function windowOf(bounds: Box, room: Room, first?: GraphPoint): Window {
  const { x, y, k } = fitView(bounds, room, false, room.least, first);
  const width = Math.min(room.width, bounds.width * k);
  const height = Math.min(room.height, bounds.height * k);
  const [left, top] = [Math.max(bounds.x, -x / k), Math.max(bounds.y, -y / k)];
  return {
    width: short(width),
    height: short(height),
    viewBox: [left, top, width / k, height / k].map((value) => String(short(value))).join(' '),
    k,
    cut: cutSides(bounds, { x: -left * k, y: -top * k, k }, { width, height }),
  };
}

/** The direction on the screen. From right to left, `right` and `left` change their places. */
export type Flow = 'right' | 'left' | 'down' | 'up' | 'down-rtl' | 'up-rtl';

export function isVertical(direction: Flow): boolean {
  return direction !== 'right' && direction !== 'left';
}

export function flowOf(direction: GraphDirection, rtl: boolean): Flow {
  if (!rtl) return direction;
  if (direction === 'down' || direction === 'up') return `${direction}-rtl`;
  return direction === 'right' ? 'left' : 'right';
}

/** A point as [forward, across]. All shapes are written one time, for all directions. */
type Place = readonly [number, number];

const screen: Record<Flow, (place: Place) => Place> = {
  right: ([u, v]) => [u, v],
  left: ([u, v]) => [-u, v],
  down: ([u, v]) => [v, u],
  'down-rtl': ([u, v]) => [v, u],
  up: ([u, v]) => [v, -u],
  'up-rtl': ([u, v]) => [v, -u],
};

export function placeOf(flow: Flow, { x, y }: GraphPoint): Place {
  if (flow === 'right') return [x, y];
  if (flow === 'left') return [-x, y];
  return flow === 'down' || flow === 'down-rtl' ? [y, x] : [-y, x];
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

function endOf(flow: Flow, { x, y, width, height, panel }: Box): End {
  if (!isVertical(flow)) {
    const start = flow === 'right' ? x : -x - width;
    const middle = y + height / 2;
    return { start, end: start + width, middle, near: y, far: y + height, stop: [start + width / 2, middle] };
  }
  const rtl = flow === 'down-rtl' || flow === 'up-rtl';
  const start = flow === 'down' || flow === 'down-rtl' ? y : -y - height;
  const middle = x + width / 2;
  const side = panel ? middle : rtl ? x + width - station / 2 : x + station / 2;
  return { start, end: start + height, middle, near: x, far: x + width, stop: [start + height / 2, side] };
}

export interface Shape {
  /** The `d` attribute of the line. */
  line: string;
  arrows?: string | undefined;
  /** The form of the arrows. A triangle and a ring have a fill, and a cross has only lines. */
  head?: 'cross' | 'circle' | undefined;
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

/** The straight part beside a station. The arrow fits in it. */
const straight = 30;

/**
 * Straight parts and one part of 45 degrees near the target. `stops` says which of the two places are
 * stations. The line leaves and enters a station straight, if there is space for it.
 */
function metro(
  [u1, v1]: Place,
  [u2, v2]: Place,
  stops: readonly [boolean, boolean] = [false, false],
): Place[] {
  const across = v2 - v1;
  const room = u2 - u1;
  if (across === 0 && room > 0) return [[u2, v2]];
  const size = Math.abs(across);
  let out = room > straight * 2 ? straight : 0;
  // A name is beside its station, so the line must not come to it from the side.
  let into =
    room > straight * 2 || (stops[1] && room > straight + 10)
      ? straight
      : stops[1]
        ? Math.max(0, Math.min(straight, room - 14))
        : 0;
  // A small rest makes an ugly corner. A point of the layout needs no straight part, so it gives the space.
  let rest = size - (room - out - into);
  if (rest > 0 && rest <= 24) {
    if (!stops[0]) {
      const less = Math.min(rest, out);
      out -= less;
      rest -= less;
    }
    if (!stops[1]) into -= Math.min(rest, into);
  }
  const cut = Math.max(0, Math.min(size, room - out - into));
  const from = u2 - into - cut;
  const bend: Place[] = [
    [from, v1],
    [from + cut, v1 + Math.sign(across) * cut],
  ];
  if (cut < size) bend.push([from + cut, v2]);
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
  { arrow, head, line }: Way,
  from: Place,
  to: Place,
  size: number,
): string | undefined {
  if (!arrow) return undefined;
  const length = line === 'thick' ? size * 1.4 : size;
  const one = (tip: Place, way: 1 | -1): string => {
    if (!head) {
      const [u, v] = tip;
      return draw(flow, [
        ['M', tip],
        ['L', [u - way * length, v - length * 0.5]],
        ['L', [u - way * length, v + length * 0.5]],
        ['Z'],
      ]);
    }
    const r = length * (head === 'cross' ? 0.5 : 0.4);
    const [x, y] = screen[flow]([tip[0] - way * (r + 1), tip[1]]).map(short);
    const at = (dx: number, dy: number): string =>
      `${String(short((x ?? 0) + dx))} ${String(short((y ?? 0) + dy))}`;
    if (head === 'cross') return `M${at(-r, -r)}L${at(r, r)}M${at(-r, r)}L${at(r, -r)}`;
    const round = String(short(r));
    return `M${at(-r, 0)}A${round} ${round} 0 1 0 ${at(r, 0)}A${round} ${round} 0 1 0 ${at(-r, 0)}Z`;
  };
  return one(to, 1) + (arrow === 'both' ? one(from, -1) : '');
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
      // If the layout is already far enough away, the line goes on straight.
      return before ? Math.min(v, end.near - space) : Math.max(v, end.far + space);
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
  const turn = 34;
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

function metroBack(a: End, b: End, from: Place, to: Place, places: readonly Place[]): Place[] {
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
  if (room - out * 2 < 10) return [from, ...metro(from, to, [true, true])];
  const start: Place = [from[0] + out + forward, from[1] + shift];
  const end: Place = [to[0] - out + forward, to[1] + shift];
  const size = Math.abs(shift);
  return [from, [start[0] - size, from[1]], start, ...metro(start, end), [end[0] + size, to[1]], to];
}

export type EdgeForm = 'curve' | 'metro';
export type EdgeShapes = Record<EdgeForm, Shape>;

export interface Way {
  arrow?: 'end' | 'both' | undefined;
  head?: 'cross' | 'circle' | undefined;
  line?: 'dotted' | 'thick' | undefined;
  /** The point of `via` for the label. */
  labelAt?: GraphPoint | undefined;
  via?: readonly GraphPoint[] | undefined;
  /** The place of this line in the lines that connect the same nodes, and how many there are. */
  at?: number;
  of?: number;
  /** The connections of these nodes to themselves. A way back goes around them. */
  loops?: number;
}

/** Two labels of a layout are never both as near as this to the middle of a box. */
const beforeBox = 30;

interface Route {
  parts: Part[];
  middle: Place;
  /** The layout gave the place of the label. */
  isReserved: boolean;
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
  { arrow, via = [], labelAt, at = 0, of = 1, loops = 0 }: Way,
): Route {
  const a = endOf(flow, source);
  const b = endOf(flow, target);
  const stops = via.map((stop) => placeOf(flow, stop));
  const self = source === target;
  const isCurve = form === 'curve';
  // A line of the metro map goes from station to station. A panel has no station.
  // A panel is large, so the line comes to it at the place where it is straight.
  const side = (end: End, box: Box, other: End, beside: Box): number => {
    if (!box.panel) return end.middle;
    const wanted = isCurve || beside.panel ? other.middle : other.stop[1];
    return Math.max(end.near + clear, Math.min(end.far - clear, wanted));
  };
  const from: Place = isCurve || source.panel ? [a.end, side(a, source, b, target)] : a.stop;
  const to: Place = isCurve || target.panel ? [b.start, side(b, target, a, source)] : b.stop;
  const tip = ({ panel }: Box): number => (isCurve ? 3 : panel ? 2 : station / 2 + 2);
  const tips = {
    from: [from[0] + tip(source), from[1]] as const,
    to: [to[0] - tip(target), to[1]] as const,
  };
  let label = labelAt && placeOf(flow, labelAt);
  /** The place of the label from the layout, if the line still goes through it. */
  const reserved = (places: readonly Place[]): Place | undefined =>
    places.find(([u, v]) => u === label?.[0] && v === label[1]);

  if (self || !goesAhead(source, target, a, b)) {
    const points = self ? [] : between(a.start, b.end, stops);
    const places = lanes(a, b, points, self, at, loops);
    const parts = isCurve ? curveBack(a, b, places) : toParts(metroBack(a, b, from, to, places));
    const place = reserved(points);
    return { ...tips, parts, middle: place ?? flat(places), isReserved: place !== undefined };
  }

  let points = between(a.end, b.start, stops);
  // A point beside a card is only for the name of a station.
  if (isCurve) points = points.filter(([u]) => u > a.end + 12 && u < b.start - 12);
  // A vertical station is not in the middle of its box, but the layout goes to the middle. A line that
  // comes to a box from the front goes to its station. Lines beside each other keep their space.
  if (!isCurve && of === 1)
    points = points.map((point) => {
      const [u, v] = point;
      const [near, other] = Math.abs(v - b.middle) <= Math.abs(v - a.middle) ? [b, a] : [a, b];
      for (const end of [near, other])
        if (end.stop[1] !== end.middle && Math.abs(v - end.middle) <= beforeBox) {
          const moved: Place = [u, end.stop[1]];
          if (label && u === label[0] && v === label[1]) label = moved;
          return moved;
        }
      return point;
    });
  const place = reserved(points);
  const isReserved = place !== undefined;
  const shift = points.length > 0 ? 0 : (at - (of - 1) / 2) * apart;
  if (!isCurve) {
    const places: Place[] = [from];
    if (points.length > 0)
      for (const [index, stop] of [...points, to].entries())
        places.push(...metro([from, ...points][index] ?? from, stop, [index === 0, index === points.length]));
    else if (of > 1) places.splice(0, 1, ...metroBeside(from, to, shift, ((of - 1) / 2) * apart));
    else places.push(...metro(from, to, [true, true]));
    return { ...tips, parts: toParts(places), middle: place ?? longest(places), isReserved };
  }
  const bow: readonly Place[] =
    shift !== 0 && to[0] > from[0] ? [[(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + shift]] : points;
  const all = [from, ...bow, to];
  const half = Math.floor((all.length - 1) / 2);
  const [near = from, next = to] = [all[half], all[half + 1]];
  // The curve stops at the arrow, so that the arrow continues the line also if the curve is steep.
  const room = to[0] - from[0] > 28 ? 10 : 0;
  const [first, last]: Place[] = [
    [from[0] + (arrow === 'both' ? room : 0), from[1]],
    [to[0] - (arrow ? room : 0), to[1]],
  ];
  const bends = [first ?? from, ...bow, last ?? to];
  return {
    ...tips,
    isReserved,
    parts: [
      ['M', from],
      ...(arrow === 'both' && room > 0 && first ? [['L', first] as const] : []),
      ...bends.slice(1).map((stop, index) => curve(bends[index] ?? from, stop)),
      ...(arrow && room > 0 ? [['L', to] as const] : []),
    ],
    middle: place ?? (shift !== 0 && bow[0] ? bow[0] : [(near[0] + next[0]) / 2, (near[1] + next[1]) / 2]),
  };
}

/**
 * Lines beside each other have their labels beside each other too. In a graph that goes down, the text is
 * wider than the space between two lines, so each label is at a different height.
 */
function stagger(flow: Flow, { at = 0, of = 1 }: Way): number {
  return isVertical(flow) ? (at - (of - 1) / 2) * lineHeight * 1.2 : 0;
}

/** The place on the line that is this much further. */
function along(parts: readonly Part[], [u, v]: Place, more: number): Place {
  let best: Place = [u, v];
  let nearest = Infinity;
  let last: Place = [u, v];
  for (const [command, ...places] of parts) {
    const end = places.at(-1) ?? last;
    if (command === 'M') {
      last = end;
      continue;
    }
    const [c1 = last, c2 = end] = command === 'C' ? places : [];
    for (let step = 0; step <= 40; step++) {
      const t = step / 40;
      const s = 1 - t;
      const mix = (axis: 0 | 1): number =>
        s ** 3 * last[axis] + 3 * s * s * t * c1[axis] + 3 * s * t * t * c2[axis] + t ** 3 * end[axis];
      const place: Place = [mix(0), mix(1)];
      const far = Math.hypot(place[0] - u - more, (place[1] - v) / 2);
      if (far < nearest) [best, nearest] = [place, far];
    }
    last = end;
  }
  return best;
}

/** A line to a panel goes ahead if the panel starts after the source. A station can be beside its target. */
function goesAhead(source: Box, target: Box, a: End, b: End): boolean {
  return source.panel || target.panel ? b.start > a.end : b.stop[0] > a.stop[0];
}

/** A dotted line ends at the back of its arrow. Else a piece of it shows between the arrow and the station. */
function toArrow(parts: Part[], { arrow, head, line }: Way, from: Place, to: Place, size: number): Part[] {
  if (line !== 'dotted' || !arrow || head) return parts;
  const result = [...parts];
  const last = result.at(-1);
  const before = result.at(-2)?.at(-1);
  if (last?.[0] === 'L' && Array.isArray(before) && Number(before[0]) < to[0] - size)
    result.splice(-1, 1, ['L', [to[0] - size, to[1]]]);
  const [first, second] = result;
  const next = second?.[1];
  if (arrow === 'both' && first?.[0] === 'M' && second?.[0] === 'L' && next && next[0] > from[0] + size)
    result.splice(0, 1, ['M', [from[0] + size, from[1]]]);
  return result;
}

export function edgeShape(form: EdgeForm, flow: Flow, source: Box, target: Box, way: Way = {}): Shape {
  return shapeOf(form, flow, source, target, way, route(form, flow, source, target, way));
}

function shapeOf(
  form: EdgeForm,
  flow: Flow,
  source: Box,
  target: Box,
  way: Way,
  { parts, middle, isReserved, from, to }: Route,
): Shape {
  const more = isReserved ? 0 : stagger(flow, way);
  const point = (place: Place): GraphPoint => {
    const [x, y] = screen[flow](place);
    return { x: short(x), y: short(y) };
  };
  const [a, b] = [endOf(flow, source), endOf(flow, target)];
  return {
    line: draw(flow, form === 'metro' ? toArrow(parts, way, from, to, 16) : parts),
    arrows: arrows(flow, way, from, to, form === 'curve' ? 8 : 16),
    head: way.head,
    middle: point(more === 0 ? middle : along(parts, middle, more)),
    ends: [point([a.end, a.middle]), point([b.start, b.middle])],
  };
}

/** Both forms of a connection, and the space that they need. The CSS of the look shows one of them. */
export function edgeInPicture(
  flow: Flow,
  source: Box,
  target: Box,
  way: Way = {},
  label?: string,
): { shapes: EdgeShapes; reach: Box | undefined } {
  const routes = {
    curve: route('curve', flow, source, target, way),
    metro: route('metro', flow, source, target, way),
  };
  const shapes = {
    curve: shapeOf('curve', flow, source, target, way, routes.curve),
    metro: shapeOf('metro', flow, source, target, way, routes.metro),
  };
  const reach = reachWith(flow, source, target, way, label, {
    route: (form) => routes[form],
    shape: (form) => shapes[form],
  });
  return { shapes, reach };
}

/** True if a line from the first to the second node goes forward. This is for each edge of a large graph. */
export function isAhead(flow: Flow, a: Box, b: Box): boolean {
  if (a.panel || b.panel) return goesAhead(a, b, endOf(flow, a), endOf(flow, b));
  if (!isVertical(flow)) {
    const way = b.x + b.width / 2 - a.x - a.width / 2;
    return flow === 'right' ? way > 0 : way < 0;
  }
  const way = b.y + b.height / 2 - a.y - a.height / 2;
  return flow === 'down' || flow === 'down-rtl' ? way > 0 : way < 0;
}

/** The space of a line and its label that can go outside of its two nodes. Most lines stay between them. */
export function reachOf(flow: Flow, source: Box, target: Box, way: Way, label?: string): Box | undefined {
  return reachWith(flow, source, target, way, label, {
    route: (form) => route(form, flow, source, target, way),
    shape: (form) => edgeShape(form, flow, source, target, way),
  });
}

/** What the space of a line needs, only if it needs it. */
interface Known {
  route: (form: EdgeForm) => Route;
  shape: (form: EdgeForm) => Shape;
}

function reachWith(
  flow: Flow,
  source: Box,
  target: Box,
  way: Way,
  label: string | undefined,
  known: Known,
): Box | undefined {
  const line = lineReach(flow, source, target, way, known);
  if (!line || !label) return line;
  const { width, height } = labelSize(label);
  const boxes = (['curve', 'metro'] as const).map((form) => {
    const { x, y } = known.shape(form).middle;
    return { x: x - width / 2, y: y - height / 2, width, height };
  });
  return boundsOf([line, ...boxes], 0);
}

function lineReach(flow: Flow, source: Box, target: Box, way: Way, known: Known): Box | undefined {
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
    known.route(form).parts.flatMap(([, ...rest]) => rest.map(screen[flow])),
  );
  const [x, y] = [Math.min(...places.map(([left]) => left)), Math.min(...places.map(([, top]) => top))];
  return {
    x,
    y,
    width: Math.max(...places.map(([left]) => left)) - x,
    height: Math.max(...places.map(([, top]) => top)) - y,
  };
}

/**
 * Lines of the metro map from the same station are together until their bend. The label goes to the middle of
 * the longest part that no other line has.
 */
export function freeMiddle(
  flow: Flow,
  source: Box,
  target: Box,
  way: Way,
  others: readonly (readonly [source: Box, target: Box, way: Way])[],
): GraphPoint {
  const placesOf = ([a, b, rest]: readonly [Box, Box, Way]): Place[] =>
    route('metro', flow, a, b, rest).parts.flatMap(([, place]) => (place ? [place] : []));
  const own = placesOf([source, target, way]);
  const beside = others.map(placesOf);
  let best: Place | undefined;
  let length = 12;
  for (const [index, start] of own.entries()) {
    const end = own[index + 1];
    if (!end) break;
    const size = Math.hypot(end[0] - start[0], end[1] - start[1]);
    if (size <= length) continue;
    const [du, dv] = [(end[0] - start[0]) / size, (end[1] - start[1]) / size];
    // The parts of this piece that another line covers, as distances from its start.
    const covered: [number, number][] = [];
    for (const line of beside)
      for (const [at, a] of line.entries()) {
        const b = line[at + 1];
        if (!b) break;
        const off = (place: Place): number =>
          Math.abs((place[0] - start[0]) * dv - (place[1] - start[1]) * du);
        if (off(a) > 4 || off(b) > 4) continue;
        const far = (place: Place): number => (place[0] - start[0]) * du + (place[1] - start[1]) * dv;
        covered.push([Math.min(far(a), far(b)), Math.max(far(a), far(b))]);
      }
    covered.sort((a, b) => a[0] - b[0]);
    let from = 0;
    for (const [low, high] of [...covered, [size, size] as const]) {
      const free = Math.min(low, size) - from;
      if (free > length) {
        length = free;
        const half = Math.max(0, free / 2 - 8);
        const place = from + free / 2 + Math.min(half, Math.max(-half, stagger(flow, way) * du));
        best = [start[0] + du * place, start[1] + dv * place];
      }
      from = Math.max(from, high);
    }
  }
  if (!best) return edgeShape('metro', flow, source, target, way).middle;
  const [x, y] = screen[flow](best);
  return { x: short(x), y: short(y) };
}

/** The space between the nodes of a group and the limit of its panel. */
const inset = 16;
/** The space for the text at the start of a panel. */
export const titleSize = 11.5;

export interface Panel extends Box {
  panel: true;
  tone: Tone | undefined;
  id: string;
  title: readonly string[];
  /** 1 for a group that is in no other group. */
  level: number;
}

/**
 * The panels of the groups, from the outside to the inside. A group without a node has no panel. The layout,
 * the picture and the live graph use the same function, so a panel always fits its nodes.
 */
export function panelsOf(
  groups: readonly GraphGroup[],
  nodes: readonly Pick<GraphNode, 'group'>[],
  boxes: readonly Box[],
): Panel[] {
  if (groups.length === 0) return [];
  const byId = new Map(groups.map((group) => [group.id, group]));
  const inside = new Map<string, Box[]>();
  const add = (id: string, box: Box): void => {
    const list = inside.get(id) ?? [];
    list.push(box);
    inside.set(id, list);
  };
  for (const [at, { group }] of nodes.entries()) {
    const box = boxes[at];
    if (box && group !== undefined && byId.has(group)) add(group, box);
  }
  const panels = groups.map((group) => {
    let level = 1;
    // A group cannot be in itself. Wrong data must not make an endless loop.
    for (let up = byId.get(group.parent ?? ''); up && level <= groups.length; up = byId.get(up.parent ?? ''))
      level++;
    return { group, level };
  });
  const result = new Map<string, Panel>();
  for (const { group, level } of panels.toSorted((a, b) => b.level - a.level)) {
    const list = inside.get(group.id);
    if (!list) continue;
    const { x, y, width, height } = boundsOf(list, inset);
    const title = wrap(group.label, width - 24, titleSize, true);
    const top = title.length * lineHeight + 6;
    const panel = {
      id: group.id,
      panel: true,
      tone: toneOf(group.tone),
      x,
      y: y - top,
      width,
      height: height + top,
      title,
      level,
    } as const;
    result.set(group.id, panel);
    if (group.parent !== undefined && group.parent !== group.id) add(group.parent, panel);
  }
  return [...result.values()].toReversed();
}

/** The number of panels that this point is in. */
export function levelAt({ x, y }: GraphPoint, panels: readonly Panel[]): number {
  let level = 0;
  for (const panel of panels)
    if (x > panel.x && x < panel.x + panel.width && y > panel.y && y < panel.y + panel.height)
      level = Math.max(level, panel.level);
  return level;
}
