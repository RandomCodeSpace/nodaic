// Finds out what is in an option, without ECharts: the server needs it for the name, the legend and the height.
import { isPart, items, nameOf, numberOf, part, parts, textOf, valueOf, type Part } from './json.ts';
import type { ChartData, ChartOption } from './types.ts';
import { isSeriesType, type ChartWords, type SeriesType } from './words.ts';

/** One axis that the user can zoom, or several axes that move together. */
export interface ZoomAxis {
  /** It stays the same after a change of the data. */
  id: string;
  /** Where ECharts finds the axes. */
  target: 'xAxisIndex' | 'yAxisIndex' | 'singleAxisIndex';
  indexes: readonly number[];
  name: string;
  /** The labels of a category axis. Another axis has none. */
  labels: readonly string[] | null;
  /** What the option shows at the start, in percent. */
  start: Range;
}
export type Range = readonly [from: number, to: number];
export const full: Range = [0, 100];

export type LegendMark = 'line' | 'dash' | 'dot';

export interface Reading {
  title: string;
  subtitle: string;
  /** What a screen reader says for the type. */
  type: SeriesType | null;
  points: number;
  /** The names in the legend. With one name there is none. */
  legend: readonly string[];
  /** The names that the option hides at the start. */
  hidden: readonly string[];
  /** The largest number of rows of an axis whose labels are one below the other. */
  rows: number;
  axes: readonly ZoomAxis[];
  /** The names of the value axes at the left and at the right. They are above the drawing, where they are easy to read. */
  units: readonly [left: string, right: string];
  /** What a name in the legend is in the drawing. Without one, it is an area. */
  marks: ReadonlyMap<string, LegendMark>;
  /** It has no axes, but the user can make it larger and move it. */
  free: boolean;
}

const movable: ReadonlySet<unknown> = new Set(['graph', 'tree', 'sankey', 'treemap']);
export const isMovable = (type: unknown): boolean => movable.has(type);

/** How large such a drawing can become. */
export const largest = 12;

/** An option with a timeline or with rules for some sizes has its content one level lower. */
export const contentOf = (option: ChartOption): Part =>
  isPart(option['baseOption']) ? option['baseOption'] : option;

/** These have a name in the legend for each entry of their data. */
const byEntry: ReadonlySet<unknown> = new Set(['pie', 'funnel', 'radar', 'chord']);
/** These do not need an axis or a legend, because their labels say all. */
const alone: ReadonlySet<unknown> = new Set(['tree', 'treemap', 'sunburst', 'sankey', 'gauge', 'parallel']);

export const isCategory = (axis: Part): boolean =>
  axis['type'] === 'category' || (axis['type'] === undefined && Array.isArray(axis['data']));

export const labelsOf = (axis: Part): string[] => items(axis['data']).map((entry) => textOf(valueOf(entry)));

/** The rows of a dataset. With a transform, only ECharts knows them. */
export function datasetOf(content: Part, series: Part): Part | undefined {
  const all = parts(content['dataset']);
  const found = all[numberOf(series['datasetIndex']) ?? 0];
  return found && !found['transform'] ? found : undefined;
}

/** The names of the columns of a dataset. */
export function dimensionsOf(dataset: Part): string[] {
  const own = items(dataset['dimensions']);
  if (own.length > 0) return own.map((entry) => nameOf(entry) || textOf(entry));
  const { source } = dataset;
  if (isPart(source)) return Object.keys(source);
  const [first] = items(source);
  if (isPart(first)) return Object.keys(first);
  return hasHead(dataset) ? items(first).map(textOf) : [];
}

export function hasHead(dataset: Part): boolean {
  if (dataset['sourceHeader'] !== undefined) return Boolean(dataset['sourceHeader']);
  const first = items(items(dataset['source'])[0]);
  return first.length > 0 && first.every((cell) => cell === null || typeof cell === 'string');
}

/** The name of a series: its own one, the one of its column, or its place. */
export function seriesName(content: Part, series: Part, place: number, words: ChartWords): string {
  const own = textOf(series['name']);
  if (own) return own;
  const dataset = Array.isArray(series['data']) ? undefined : datasetOf(content, series);
  if (dataset && series['seriesLayoutBy'] !== 'row') {
    const names = dimensionsOf(dataset);
    const encode = part(series['encode']);
    const code = [encode['y'], encode['value'], encode['x']].map((entry) =>
      Array.isArray(entry) ? undefined : entry,
    );
    const column = code.find((entry) => entry !== undefined) ?? place + 1;
    const name = typeof column === 'number' ? names[column] : textOf(column);
    if (name) return name;
  }
  // A series that is alone has the name of the chart.
  if (seriesOf(content).length === 1)
    return textOf(parts(content['title'])[0]?.['text']) || words.columns.value;
  return words.series(place + 1);
}

/** A series that only holds others at their place, for example below the bars of a waterfall. */
export function isHelper(series: Part): boolean {
  const { color, opacity } = part(series['itemStyle']);
  return opacity === 0 || isClear(color) || (series['type'] === 'line' && isClear(series['color']));
}
export const isClear = (color: unknown): boolean =>
  typeof color === 'string' &&
  /^(?:transparent|none|#[\da-f]{3}0|#[\da-f]{6}00|rgba\([^)]*,\s*0?\.?0*\))$/i.test(color.trim());

function legendOf(content: Part, series: readonly Part[], words: ChartWords): string[] {
  const names = series.flatMap((one, place) => {
    const { type } = one;
    if (alone.has(type)) return [];
    if (type === 'graph') return parts(one['categories']).map(nameOf);
    if (type === 'themeRiver') return items(one['data']).map((row) => textOf(items(row)[2]));
    if (byEntry.has(type)) {
      const nodes = items(one['data'] ?? one['nodes']);
      if (nodes.length > 0) return nodes.map(nameOf);
      const dataset = datasetOf(content, one);
      const rows = items(dataset?.['source']);
      return rows.slice(dataset && hasHead(dataset) ? 1 : 0).map((row) => textOf(items(row)[0]));
    }
    return isHelper(one) ? [] : [seriesName(content, one, place, words)];
  });
  return [...new Set(names)].filter(Boolean);
}

function countOf(content: Part, series: readonly Part[]): number {
  let shared = 0;
  let sum = 0;
  for (const one of series) {
    const own = items(one['data'] ?? one['links'] ?? one['nodes']);
    const first = own[0];
    // A radar has its numbers in one entry, and a tree has its entries below each other.
    const count = isPart(first)
      ? own.reduce<number>((total, entry) => total + weightOf(entry), 0)
      : own.length || rowsOf(datasetOf(content, one)).length;
    shared = Math.max(shared, count);
    sum += count;
  }
  const { type } = series[0] ?? {};
  return series.length > 1 && !['line', 'bar', 'pictorialBar'].includes(textOf(type)) ? sum : shared;
}

function weightOf(entry: unknown): number {
  const { children } = part(entry);
  return Array.isArray(children) && children.length > 0
    ? children.reduce<number>((total, child) => total + weightOf(child), 0)
    : 1;
}

/** The rows of a dataset without its head. */
export function rowsOf(dataset: Part | undefined): readonly unknown[] {
  const source = dataset?.['source'];
  if (isPart(source)) {
    const columns = Object.values(source).map(items);
    return (columns[0] ?? []).map((_, row) => columns.map((column) => column[row]));
  }
  return items(source).slice(dataset && Array.isArray(items(source)[0]) && hasHead(dataset) ? 1 : 0);
}

/** How many values a series has. */
export function valuesIn(content: Part, series: Part): number {
  if (Array.isArray(series['data'])) return series['data'].length;
  const dataset = datasetOf(content, series);
  // In this form, the first cell of each row is a name.
  return series['seriesLayoutBy'] === 'row'
    ? items(items(dataset?.['source'])[0]).length - 1
    : rowsOf(dataset).length;
}

/** The two axes of a series in a grid. */
export function axesOf(content: Part, series: Part): { x: number; y: number; xAxis: Part; yAxis: Part } {
  const x = numberOf(series['xAxisIndex']) ?? 0;
  const y = numberOf(series['yAxisIndex']) ?? 0;
  return {
    x,
    y,
    xAxis: parts(content['xAxis'])[x] ?? {},
    yAxis: parts(content['yAxis'])[y] ?? {},
  };
}

const inGrid: ReadonlySet<unknown> = new Set([
  'line',
  'bar',
  'scatter',
  'effectScatter',
  'boxplot',
  'candlestick',
  'heatmap',
  'lines',
  'pictorialBar',
  'custom',
]);

export const isInGrid = (series: Part): boolean =>
  inGrid.has(series['type']) &&
  (series['coordinateSystem'] === undefined || series['coordinateSystem'] === 'cartesian2d');

function labelsFor(content: Part, axis: Part): readonly string[] {
  const own = labelsOf(axis);
  if (own.length > 0) return own;
  // Without `data`, the first column of the dataset has the labels.
  const [dataset] = parts(content['dataset']);
  const [key] = dataset ? dimensionsOf(dataset) : [];
  return rowsOf(dataset).map((row) => textOf(isPart(row) && key ? row[key] : items(row)[0]));
}

function zoomAxes(content: Part, series: readonly Part[], words: ChartWords): ZoomAxis[] {
  const found = new Map<string, ZoomAxis>();
  const zooms = parts(content['dataZoom']);
  const add = (target: ZoomAxis['target'], index: number, axis: Part, side: string): void => {
    const place = (zoom: Part): unknown => zoom[target];
    const own = zooms.find((zoom) => {
      const at = place(zoom);
      return at === index || (Array.isArray(at) && at.includes(index));
    });
    // Without an axis, a zoom is for the first one.
    const zoom =
      own ??
      zooms.find(
        (one) =>
          index === 0 &&
          target !== 'yAxisIndex' &&
          one['yAxisIndex'] === undefined &&
          one['xAxisIndex'] === undefined &&
          one['singleAxisIndex'] === undefined,
      );
    const together = own ? items(place(own)).filter((one) => typeof one === 'number') : [];
    const indexes = together.length > 0 ? together : [index];
    const id = `${target.charAt(0)}${indexes.join('-')}`;
    const labels = isCategory(axis) ? labelsFor(content, axis) : null;
    if (!found.has(id))
      found.set(id, {
        id,
        target,
        indexes,
        name: textOf(axis['name']) || side,
        labels,
        start: zoom ? startOf(zoom, labels) : full,
      });
  };
  for (const one of series) {
    if (one['type'] === 'themeRiver' || one['coordinateSystem'] === 'singleAxis') {
      const index = numberOf(one['singleAxisIndex']) ?? 0;
      add('singleAxisIndex', index, parts(content['singleAxis'])[index] ?? {}, words.xAxis);
    }
    if (!isInGrid(one)) continue;
    const { x, y, xAxis, yAxis } = axesOf(content, one);
    const [isBaseX, isBaseY] = [xAxis, yAxis].map((axis) => isCategory(axis) || axis['type'] === 'time');
    // The values of a category follow it. Without a category, the two axes do not depend on each other.
    if (isBaseX || !isBaseY) add('xAxisIndex', x, xAxis, words.xAxis);
    if (isBaseY || !isBaseX) add('yAxisIndex', y, yAxis, words.yAxis);
  }
  return [...found.values()].filter(({ labels }) => labels === null || labels.length > 1);
}

function startOf(zoom: Part, labels: readonly string[] | null): Range {
  const at = (value: unknown): number | null => {
    if (!labels || labels.length < 2) return null;
    const index = typeof value === 'string' ? labels.indexOf(value) : numberOf(value);
    return index === null || index < 0 ? null : (index / (labels.length - 1)) * 100;
  };
  const from = numberOf(zoom['start']) ?? at(zoom['startValue']) ?? 0;
  const to = numberOf(zoom['end']) ?? at(zoom['endValue']) ?? 100;
  const [low, high] = [Math.min(from, to), Math.max(from, to)].map((one) => Math.min(100, Math.max(0, one)));
  return low === undefined || high === undefined || low === high ? full : [low, high];
}

/** Titles in a corner go above the chart. One in the middle, for example of a ring, stays in the drawing. */
export function isHeading(title: Part, place: number): boolean {
  if (place > 0) return false;
  const { top, bottom, left } = title;
  if (bottom !== undefined) return false;
  const beside = typeof left === 'number' ? left > 100 : /^(?:[3-9]\d|2[5-9])(?:\.\d+)?%$/.test(textOf(left));
  if (beside && left !== '50%') return false;
  return (
    top === undefined ||
    top === 'top' ||
    top === 'auto' ||
    (typeof top === 'number' ? top < 60 : /^1?\d(?:\.\d+)?%$/.test(textOf(top)))
  );
}

/** Several grids have their axes at several places, so their names stay at the axes. */
export function unitsOf(content: Part): readonly [string, string] {
  const series = seriesOf(content).filter(isInGrid);
  if (series.length === 0 || parts(content['grid']).length > 1) return ['', ''];
  const sides: [string, string] = ['', ''];
  for (const [at, axis] of parts(content['yAxis']).entries()) {
    if (axis['show'] === false || at > 1) continue;
    const side = axis['position'] === 'right' || (at === 1 && axis['position'] !== 'left') ? 1 : 0;
    sides[side] ||= textOf(axis['name']);
  }
  return sides;
}

function marksOf(content: Part, series: readonly Part[], words: ChartWords): Map<string, LegendMark> {
  const marks = new Map<string, LegendMark>();
  for (const [place, one] of series.entries()) {
    const { type } = one;
    const dash = part(one['lineStyle'])['type'];
    if (type === 'graph') for (const name of parts(one['categories']).map(nameOf)) marks.set(name, 'dot');
    const mark =
      type === 'line'
        ? dash === 'dashed' || dash === 'dotted'
          ? 'dash'
          : 'line'
        : type === 'scatter' || type === 'effectScatter'
          ? 'dot'
          : undefined;
    if (mark) marks.set(seriesName(content, one, place, words), mark);
  }
  return marks;
}

export const seriesOf = (content: Part): readonly Part[] => parts(content['series']);

export function readOption(option: ChartOption, words: ChartWords): Reading {
  const content = contentOf(option);
  const series = seriesOf(content);
  const types = new Set(series.map(({ type }) => type));
  const [type] = types;
  const [title] = parts(content['title']);
  const shown = title && title['show'] !== false && isHeading(title, 0) ? title : {};
  const legend = legendOf(content, series, words);
  const selected = part(part(parts(content['legend'])[0])['selected']);
  const heights = series.filter(isInGrid).map((one) => {
    const { yAxis } = axesOf(content, one);
    return isCategory(yAxis) ? labelsFor(content, yAxis).length : 0;
  });
  const grids = Math.max(1, parts(content['grid']).length);
  return {
    title: textOf(shown['text']),
    subtitle: textOf(shown['subtext']),
    type: types.size === 1 && isSeriesType(type) ? type : null,
    points: countOf(content, series),
    legend,
    hidden: legend.filter((name) => selected[name] === false),
    rows: Math.max(0, ...heights) * grids,
    axes: zoomAxes(content, series, words),
    units: unitsOf(content),
    marks: marksOf(content, series, words),
    free: series.length > 0 && series.every((one) => isMovable(one['type']) && one['roam'] !== false),
  };
}

export function readChart(chart: ChartData, words: ChartWords): Reading {
  const count = chart.categories.length;
  return {
    title: chart.title,
    subtitle: '',
    type: chart.kind === 'bar' ? 'bar' : 'line',
    points: chart.series.length > 0 ? count : 0,
    legend: chart.series.slice(0, 4).map(({ name }) => name),
    hidden: [],
    rows: 0,
    axes:
      count > 1
        ? [
            {
              id: 'x0',
              target: 'xAxisIndex',
              indexes: [0],
              name: chart.xTitle || words.xAxis,
              labels: chart.categories,
              start: full,
            },
          ]
        : [],
    units: [chart.yTitle, ''],
    marks: new Map(
      chart.series.flatMap(({ name }, place) =>
        chart.kind === 'bar' && place === 0 ? [] : [[name, 'line'] as const],
      ),
    ),
    free: false,
  };
}
