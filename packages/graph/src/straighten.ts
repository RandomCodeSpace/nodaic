import { isVertical, type Box } from './geometry.ts';
import type { GraphDirection, GraphPoint, GraphSize } from './types.ts';

/** A long connection of a layout: its two nodes, and the points between them. */
export interface LongWay {
  from: Box;
  to: Box;
  via: { x: number; y: number }[];
  /** The space of its text, around one of the points. */
  label?: { at: GraphPoint; width: number; height: number } | undefined;
}

/** The space between a line and a card, and between two lines. */
const clear = 14;
const apart = 14;

/** A lane: a flat line from `from` to `to` in the direction of the graph, at the place `at` across it. */
interface Lane {
  from: number;
  to: number;
  at: number;
}

/**
 * Dagre leads a long line around each node alone, so it goes in steps. If one flat lane is free for all of its way, the
 * line takes that one. The points move, and their number stays.
 */
export function straighten(
  ways: readonly LongWay[],
  boxes: readonly Box[],
  /** All connections, from node to node. A lane should cross as few of them as possible. */
  links: readonly (readonly [from: Box, to: Box])[],
  direction: GraphDirection,
): void {
  const down = isVertical(direction);
  const way = direction === 'right' || direction === 'down' ? 1 : -1;
  const across = down ? 'x' : 'y';
  const along = down ? 'y' : 'x';
  const size = down ? ('width' as const) : ('height' as const);
  const long = down ? ('height' as const) : ('width' as const);
  const middle = (box: Box, axis: 'x' | 'y'): number =>
    box[axis] + (axis === across ? box[size] : box[long]) / 2;
  const lanes: Lane[] = ways.map(() => ({ from: 0, to: 0, at: Number.NaN }));

  for (const [index, { from, to, via, label }] of ways.entries()) {
    const values = via.map((point) => point[across]);
    // A way back goes beside its two cards.
    const isBack = (middle(to, along) - middle(from, along)) * way <= 0;
    // One line forward with one point has only one bend, and that is not a step.
    if (!isBack && via.length < 2) continue;
    const places = [
      ...via.map((point) => point[along]),
      ...(isBack ? [from, to].flatMap((box) => [box[along], box[along] + box[long]]) : []),
    ];
    const [low, high] = [Math.min(...places), Math.max(...places)];
    const [a, b] = [middle(from, across), middle(to, across)];
    const wide = label ? label[size] / 2 : 0;
    const isFree = (lane: number): boolean => {
      for (const box of boxes) {
        if (box === from || box === to) continue;
        const [start, end] = [box[along], box[along] + box[long]];
        const isLabel =
          label !== undefined &&
          label.at[along] + label[long] / 2 > start &&
          label.at[along] - label[long] / 2 < end;
        if ((high < start || low > end) && !isLabel) continue;
        const space = (isLabel ? Math.max(clear, wide + 4) : clear) + box[size] / 2;
        if (Math.abs(lane - box[across] - box[size] / 2) < space) return false;
      }
      return ways.every((other, at) => {
        if (at === index) return true;
        const done = lanes[at];
        if (done && !Number.isNaN(done.at)) {
          if (done.to < low - clear || done.from > high + clear) return true;
          return Math.abs(done.at - lane) >= apart;
        }
        return other.via.every(
          (point) =>
            point[along] < low - clear ||
            point[along] > high + clear ||
            Math.abs(point[across] - lane) >= apart,
        );
      });
    };
    const crossings = (lane: number): number =>
      links.filter(([one, other]) => {
        // The line itself, or one that only turns back.
        if ((one === from && other === to) || (one === to && other === from)) return false;
        const [v1, v2] = [middle(one, across), middle(other, across)];
        const [u1, u2] = [middle(one, along), middle(other, along)];
        return (v1 - lane) * (v2 - lane) < 0 && Math.max(u1, u2) > low && Math.min(u1, u2) < high;
      }).length;
    const outside = isBack
      ? [
          Math.min(from[across], to[across]) - clear - 2,
          Math.max(from[across] + from[size], to[across] + to[size]) + clear + 2,
        ]
      : [];
    const cost = (lane: number): number =>
      Math.abs(lane - a) +
      Math.abs(lane - b) +
      crossings(lane) * 90 +
      // Too near to one of its cards, a way back needs one more step around it.
      (isBack && [from, to].some((box) => Math.abs(lane - middle(box, across)) < box[size] / 2 + clear)
        ? 200
        : 0) +
      // A line without any bend is the best one.
      (isBack || lane === a || lane === b ? 0 : 20);
    const best = [...new Set([...(isBack ? [] : [a, b]), ...outside, ...values])]
      .filter(isFree)
      .toSorted((one, other) => cost(one) - cost(other))[0];
    if (best === undefined) continue;
    for (const point of via) point[across] = best;
    lanes[index] = { from: low, to: high, at: best };
  }
}

/**
 * Dagre puts a node some pixels beside the one before it, if that makes the sum of all ways smaller. A person sees a line
 * that is not straight. If there is space, the node moves to the place of its neighbour.
 */
export function alignNodes(
  middles: { x: number; y: number }[],
  sizes: readonly GraphSize[],
  links: readonly { from: number; to: number }[],
  direction: GraphDirection,
): void {
  const down = isVertical(direction);
  const [across, along] = down ? (['x', 'y'] as const) : (['y', 'x'] as const);
  const [size, long] = down ? (['width', 'height'] as const) : (['height', 'width'] as const);
  const few = 16;
  const isFree = (at: number, place: number): boolean =>
    middles.every((other, index) => {
      const [own, own2, box] = [middles[at], sizes[at], sizes[index]];
      if (index === at || !own || !own2 || !box) return true;
      if (Math.abs(other[along] - own[along]) >= (own2[long] + box[long]) / 2) return true;
      return Math.abs(other[across] - place) >= (own2[size] + box[size]) / 2 + 12;
    });
  const way = direction === 'right' || direction === 'down' ? 1 : -1;
  const ahead = links.filter(
    ({ from, to }) => ((middles[to]?.[along] ?? 0) - (middles[from]?.[along] ?? 0)) * way > 0,
  );
  const count = (key: 'from' | 'to'): Map<number, number> => {
    const all = new Map<number, number>();
    for (const link of ahead) all.set(link[key], (all.get(link[key]) ?? 0) + 1);
    return all;
  };
  const [out, into] = [count('from'), count('to')];
  const ordered = ahead.toSorted(
    (one, other) => ((middles[one.from]?.[along] ?? 0) - (middles[other.from]?.[along] ?? 0)) * way,
  );
  for (const { from, to } of ordered) {
    const [a, b] = [middles[from], middles[to]];
    // Only a single line from one to the other. A node between two others is in the middle on purpose.
    if (!a || !b || out.get(from) !== 1 || into.get(to) !== 1) continue;
    const far = Math.abs(a[across] - b[across]);
    if (far > 0 && far <= few && isFree(to, a[across])) b[across] = a[across];
  }
}
