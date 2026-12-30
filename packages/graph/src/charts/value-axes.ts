// The scales of the value axes in a foreign option. ECharts knows the sums of stacked series, the rows of a dataset and what
// a person hid, so this is a step of ECharts: after it has its data, and before it gives the axes their scale.
import { registerProcessor } from 'echarts/core';
import { part, type Part } from './json.ts';
import { scalesFor, type Scale } from './scale.ts';

/** What a designed axis says to this step. An axis without it has a scale of its author, or it is not ours. */
export interface AxisRoom {
  parts: readonly [number, number];
  /** Zero does not have to be in the scale. */
  free: boolean;
  /** No part of this number, for example no half of a person. */
  whole: number;
  /** The width of the drawing in pixels, for an axis at the bottom: its longest number needs room. */
  width?: number | undefined;
}
export const roomKey = 'nodaicRoom';

/** What this file reads from the model of ECharts, which has no types for it. */
interface AxisModel {
  componentIndex: number;
  option: Part;
}
interface SeriesModel {
  subType: string;
  get: (key: string) => unknown;
  getData: () => SeriesData;
}
interface SeriesData {
  getApproximateExtent: (name: string) => [number, number];
  /** The columns of an axis: a box plot has five. */
  mapDimensionsAll: (axis: string) => string[];
  getCalculationInfo: (key: string) => unknown;
}
interface Model {
  eachComponent: (query: string, run: (model: AxisModel) => void) => void;
  eachSeries: (run: (model: SeriesModel) => void) => void;
}

interface Axis {
  option: Part;
  room: AxisRoom;
  min: number;
  max: number;
  whole: number;
}

/** The columns with the values that a person sees. For a stacked series, these are the sums. */
function columnsOf(data: SeriesData, axis: string): Set<string> {
  const [stacked, sums] = ['stackedDimension', 'stackResultDimension'].map((key) =>
    data.getCalculationInfo(key),
  );
  return new Set(
    data.mapDimensionsAll(axis).map((name) => (name === stacked && typeof sums === 'string' ? sums : name)),
  );
}

const emptyIn = (scales: readonly Scale[], axes: readonly Axis[]): number =>
  scales.reduce((sum, { min, max }, at) => {
    const axis = axes[at];
    return sum + (axis ? 1 - (axis.max - axis.min) / (max - min) : 0);
  }, 0);

/** The axes at both sides of one drawing have the same lines. */
function together(axes: readonly Axis[]): Scale[] {
  const [first] = axes;
  if (!first) return [];
  const { parts } = first.room;
  let best = scalesFor(axes, parts);
  if (axes.length === 1) return best;
  // With zero at one line for all of them, a scale can be half empty. Then only the lines are the same.
  let least = emptyIn(best, axes) - 0.15;
  for (let count = parts[0]; count <= parts[1]; count++) {
    const scales = axes.flatMap((axis) => scalesFor([axis], [count, count]));
    const empty = emptyIn(scales, axes);
    if (scales.length === axes.length && empty < least) [best, least] = [scales, empty];
  }
  return best;
}

/** A scale that starts near the smallest value, for an author who asks for it. */
function near({ min, max, room, whole }: Axis): Scale | undefined {
  if (max <= min) return undefined;
  let best: Scale | undefined;
  for (let count = room.parts[1]; count > 0; count--) {
    const { interval } = scalesFor([{ min: 0, max: max - min, whole }], [count, count])[0] ?? {};
    if (interval === undefined) continue;
    const [from, to] = [Math.floor(min / interval + 1e-9), Math.ceil(max / interval - 1e-9)];
    if (to - from > room.parts[1]) continue;
    const scale = {
      min: Number((from * interval).toPrecision(12)),
      max: Number((to * interval).toPrecision(12)),
      interval,
    };
    if (!best || scale.max - scale.min < best.max - best.min) best = scale;
  }
  return best;
}

/** The numbers below a drawing must not lie on each other. A letter has about 7 px. */
function hasRoom({ min, max, interval }: Scale, { option, room }: Axis): boolean {
  if (room.width === undefined) return true;
  const { formatter } = part(option['axisLabel']);
  const text = (value: number): string =>
    typeof formatter === 'function' ? String(Reflect.apply(formatter, undefined, [value])) : String(value);
  const count = Math.round((max - min) / interval);
  const longest = Math.max(
    ...Array.from(
      { length: count + 1 },
      (_, at) => text(Number((min + at * interval).toPrecision(12))).length,
    ),
  );
  return (longest * 7 + 8) * count <= room.width;
}

function setScales(model: Model): void {
  for (const dim of ['x', 'y'] as const) {
    const axes = new Map<number, Axis>();
    model.eachComponent(`${dim}Axis`, ({ componentIndex, option }) => {
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only `free.ts` writes it
      const room = option[roomKey] as AxisRoom | undefined;
      if (room) axes.set(componentIndex, { option, room, min: Infinity, max: -Infinity, whole: room.whole });
    });
    if (axes.size === 0) continue;
    model.eachSeries((series) => {
      if ((series.get('coordinateSystem') ?? 'cartesian2d') !== 'cartesian2d') return;
      const axis = axes.get(Number(series.get(`${dim}AxisIndex`) ?? 0));
      if (!axis) return;
      const data = series.getData();
      for (const name of columnsOf(data, dim)) {
        const [min, max] = data.getApproximateExtent(name);
        if (min <= max) [axis.min, axis.max] = [Math.min(axis.min, min), Math.max(axis.max, max)];
      }
    });
    const grids = new Map<unknown, Axis[]>();
    for (const axis of axes.values()) {
      const key = axis.room.free ? axis : (axis.option['gridIndex'] ?? 0);
      grids.set(key, [...(grids.get(key) ?? []), axis]);
    }
    for (const group of grids.values()) {
      const used = group.filter(({ min, max }) => min <= max && Number.isFinite(max - min));
      if (used.length === 0) continue;
      const [one] = used;
      if (one?.room.free) {
        const scale = near(one);
        if (scale) Object.assign(one.option, scale);
        continue;
      }
      for (const axis of used) [axis.min, axis.max] = [Math.min(0, axis.min), Math.max(0, axis.max)];
      let scales = together(used);
      if (scales.some((scale, at) => used[at] && !hasRoom(scale, used[at])))
        scales = together(used.map((axis) => ({ ...axis, room: { ...axis.room, parts: [2, 3] } })));
      for (const [at, { option }] of used.entries()) Object.assign(option, scales[at]);
    }
  }
}

let isThere = false;
/** One time for a page. Charts that are not ours have no such axis, so nothing changes for them. */
export function scaleAxes(): void {
  if (isThere) return;
  isThere = true;
  // After the filter of a zoom, which is 1000: the values follow the visible categories.
  registerProcessor(1500, (model: unknown) => {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- ECharts has no types for its model
    setScales(model as Model);
  });
}
