/* oxlint-disable oxc/no-map-spread -- the foreign option must not change, and each entry gets new fields */
// The rows of a chart, for a table that says the same as the drawing.
import {
  allText,
  isPart,
  isPlainName,
  items,
  nameOf,
  numberOf,
  part,
  parts,
  textOf,
  valueOf,
  type Part,
} from './json.ts';
import {
  axesOf,
  contentOf,
  datasetOf,
  dimensionsOf,
  isCategory,
  isHelper,
  isInGrid,
  labelsOf,
  rowsOf,
  seriesName,
  seriesOf,
} from './read.ts';
import type { ChartData, ChartOption } from './types.ts';
import { chartEnglish, type ChartWords } from './words.ts';

export type ChartCell = string | number | null;

export interface ChartRow {
  /** The place of the row, from 0. */
  id: string;
  cells: readonly ChartCell[];
}

/** A column for `Table` and for `DataTable`. */
export interface ChartColumn {
  key: string;
  header: string;
  numeric: boolean;
  cell: (row: ChartRow) => string;
  value: (row: ChartRow) => ChartCell;
}

export interface ChartTable {
  columns: readonly ChartColumn[];
  rows: readonly ChartRow[];
}

type Cells = readonly (readonly ChartCell[])[];

/** Gives a number its text. Without a result, the number gets the form of the language. */
export type ChartFormat = (value: number, column: { header: string; place: number }) => string | undefined;

interface TableForm {
  language: string | undefined;
  format: ChartFormat | undefined;
  /** The first column has the names of the categories. */
  category?: boolean;
}

function table(
  headers: readonly string[],
  cells: Cells,
  { language, format, category = false }: TableForm,
): ChartTable | null {
  if (cells.length === 0) return null;
  // Only when a cell shows a number, because the program that builds the documentation has no `Intl`. A number has at most
  // 17 digits, so a table shows exactly what the data say.
  const make = (useGrouping: boolean): ((cell: number) => string) => {
    let own: Intl.NumberFormat | undefined;
    return (cell) =>
      (own ??= new Intl.NumberFormat(language, { maximumSignificantDigits: 17, useGrouping })).format(cell);
  };
  const [grouped, plain] = [make(true), make(false)];
  return {
    columns: headers.map((header, at) => {
      const isPlain = (category && at === 0) || isPlainName(header);
      const show = (cell: ChartCell | undefined): string => {
        if (typeof cell !== 'number') return cell ?? '–';
        return (
          format?.(cell, { header, place: at }) ??
          (isPlain && Number.isInteger(cell) ? plain(cell) : grouped(cell))
        );
      };
      return {
        key: String(at),
        header,
        numeric: cells.some((row) => typeof row[at] === 'number'),
        cell: (row) => show(row.cells[at]),
        value: (row) => row.cells[at] ?? null,
      };
    }),
    rows: cells.map((row, at) => ({
      id: String(at),
      cells: headers.map((_, column) => row[column] ?? null),
    })),
  };
}

/** A text such as "12" is a number, but "007" is the name of something. */
const cellOf = (value: unknown): ChartCell => {
  const number = numberOf(value);
  return number !== null && (typeof value === 'number' || String(number) === textOf(value).trim())
    ? number
    : allText(value) || null;
};

/** All rows in one table, with the name of the series in the first column if there are several. */
type Long = (one: Part, name: string) => (readonly ChartCell[])[];

/**
 * The rows of a chart as a table. It has the same input as `Chart` or `FreeChart`. The result is `null` if the chart has
 * no form that a table can show, for example several types of series together. Then describe the chart in a text.
 * `format` gives a number of a column a text of your own.
 */
export function chartTable(
  chart: ChartData | { option: ChartOption },
  own?: Partial<ChartWords>,
  format?: ChartFormat,
): ChartTable | null {
  const words = { ...chartEnglish, ...own };
  const form: TableForm = { language: words.numbers, format };
  if (!('option' in chart)) {
    const { categories, series, xTitle } = chart;
    return table(
      [xTitle || words.category, ...series.map(({ name }) => name)],
      categories.map((label, row) => [label, ...series.map(({ values }) => numberOf(values[row]))]),
      { ...form, category: true },
    );
  }
  const content = contentOf(chart.option);
  const series = seriesOf(content).filter((one) => !isHelper(one));
  const [first] = series;
  if (!first) return null;
  const same = series.every(({ type }) => type === first['type']);
  const { columns } = words;
  const long = (headers: readonly string[], rows: Long): ChartTable | null => {
    const many = series.length > 1;
    return table(
      many ? [columns.series, ...headers] : headers,
      series.flatMap((one, place) => {
        const name = seriesName(content, one, place, words);
        return rows(one, name).map((row) => (many ? [name, ...row] : row));
      }),
      form,
    );
  };

  const dataset = series.every((one) => !Array.isArray(one['data'])) ? datasetOf(content, first) : undefined;
  if (dataset) return datasetTable(dataset, words, form);
  if (series.some((one) => !Array.isArray(one['data'] ?? one['links'] ?? one['nodes']))) return null;
  if (
    series.every((one) =>
      ['line', 'bar', 'pictorialBar', 'scatter', 'effectScatter'].includes(textOf(one['type'])),
    )
  ) {
    const wide = categoryTable(content, series, words, form);
    if (wide) return wide;
  }
  if (!same) return null;

  switch (first['type']) {
    case 'pie':
    case 'funnel':
    case 'gauge':
      return long([columns.name, columns.value], (one) =>
        items(one['data']).map((entry) => [nameOf(entry) || null, cellOf(valueOf(entry))]),
      );
    case 'line':
    case 'bar':
    case 'scatter':
    case 'effectScatter': {
      if (!isInGrid(first)) return null;
      const { xAxis, yAxis } = axesOf(content, first);
      const size = Math.max(...series.map((one) => items(valueOf(items(one['data'])[0])).length));
      if (size < 2) return null;
      const more = Array.from({ length: size - 2 }, (_, at) => `${columns.value} ${String(at + 1)}`);
      return long([textOf(xAxis['name']) || columns.x, textOf(yAxis['name']) || columns.y, ...more], (one) =>
        items(one['data']).map((entry) => items(valueOf(entry)).map(cellOf)),
      );
    }
    case 'heatmap':
      return heatTable(
        content,
        first,
        long,
        words,
        (series.length === 1 && textOf(first['name'])) || columns.value,
      );
    case 'boxplot':
    case 'candlestick': {
      if (!isInGrid(first)) return null;
      const { xAxis, yAxis } = axesOf(content, first);
      const labels = labelsOf(isCategory(xAxis) || !isCategory(yAxis) ? xAxis : yAxis);
      const names =
        first['type'] === 'boxplot'
          ? [columns.lowest, columns.lowerQuarter, columns.median, columns.upperQuarter, columns.highest]
          : [columns.open, columns.close, columns.low, columns.high];
      return long([words.category, ...names], (one) =>
        items(one['data']).map((entry, row) => [
          labels[row] ?? String(row + 1),
          ...items(valueOf(entry)).map(cellOf),
        ]),
      );
    }
    case 'radar':
      return radarTable(content, series, words, form);
    case 'sankey':
    case 'chord':
    case 'graph':
      return linkTable(first, words, series.length, form);
    case 'tree':
    case 'treemap':
    case 'sunburst':
      return long([columns.part, columns.value], (one) => branchesOf(items(one['data']), ''));
    case 'themeRiver':
      return long([columns.date, columns.name, columns.value], (one) =>
        items(one['data']).map((row) => {
          const [date, value, name] = items(row);
          return [cellOf(date), textOf(name) || null, cellOf(value)];
        }),
      );
    case 'parallel': {
      const axes = parts(content['parallelAxis']);
      return long(
        axes.map((axis, at) => textOf(axis['name']) || `${columns.value} ${String(at + 1)}`),
        (one) => items(one['data']).map((entry) => items(valueOf(entry)).map(cellOf)),
      );
    }
    default:
      return null;
  }
}

function datasetTable(dataset: Part, words: ChartWords, form: TableForm): ChartTable | null {
  const keys = dimensionsOf(dataset);
  const rows = rowsOf(dataset);
  const [first] = rows;
  if (isPart(first))
    return table(
      keys,
      rows.map((row) => keys.map((key) => cellOf(part(row)[key]))),
      { ...form, category: true },
    );
  const width = Math.max(0, ...rows.map((row) => items(row).length));
  const headers = Array.from(
    { length: width },
    (_, at) => keys[at] || `${words.columns.value} ${String(at + 1)}`,
  );
  return table(
    headers,
    rows.map((row) => items(row).map(cellOf)),
    { ...form, category: true },
  );
}

/** The axis that the values of a series stand on. `flat` is true if they go to the right and not up. */
function baseOf(content: Part, series: Part): { axis: Part; flat: boolean } | null {
  if (series['coordinateSystem'] === 'polar') {
    const [angle, radius] = ['angleAxis', 'radiusAxis'].map((key) => part(parts(content[key])[0]));
    const axis = angle && isCategory(angle) ? angle : radius;
    return axis ? { axis, flat: false } : null;
  }
  if (!isInGrid(series)) return null;
  const { xAxis, yAxis } = axesOf(content, series);
  const flat = !isCategory(xAxis) && isCategory(yAxis);
  return { axis: flat ? yAxis : xAxis, flat };
}

/** One row for each category, or for each point in time, and one column for each series. */
function categoryTable(
  content: Part,
  series: readonly Part[],
  words: ChartWords,
  form: TableForm,
): ChartTable | null {
  const bases = series.map((one) => baseOf(content, one));
  const [first] = bases;
  if (!first) return null;
  const { axis: base, flat } = first;
  const labels = labelsOf(base);
  // Two charts below each other can have the same categories.
  const same = JSON.stringify(labels);
  if (bases.some((one) => one?.flat !== flat || JSON.stringify(labelsOf(one.axis)) !== same)) return null;
  const byTime = base['type'] === 'time';
  if (labels.length === 0 && !byTime) return null;
  const places = new Map(labels.map((label, at) => [label, at]));
  const rows: ChartCell[][] = labels.map((label) => [label]);
  for (const [place, one] of series.entries())
    for (const [at, entry] of items(one['data']).entries()) {
      const value = valueOf(entry);
      let row = at;
      let cell = value;
      if (Array.isArray(value)) {
        const [x, y]: readonly unknown[] = value;
        const key = textOf(flat ? y : x);
        cell = flat ? x : y;
        const known = places.get(key) ?? (byTime ? undefined : (numberOf(key) ?? undefined));
        row = known ?? rows.length;
        if (known === undefined) {
          places.set(key, row);
          rows.push([key]);
        }
      }
      // The place comes from the data, so it can be a wrong number.
      const line = Number.isInteger(row) && row >= 0 ? rows.at(row) : undefined;
      if (line) line[place + 1] = cellOf(cell);
    }
  return table(
    [
      textOf(base['name']) || (byTime ? words.columns.date : words.category),
      ...series.map((one, place) => seriesName(content, one, place, words)),
    ],
    rows,
    { ...form, category: true },
  );
}

/** A cell names its category, or gives the place of it. */
const categoryAt = (labels: readonly string[], value: unknown): ChartCell =>
  (typeof value === 'number' ? labels[value] : undefined) ?? cellOf(value);

function heatTable(
  content: Part,
  first: Part,
  long: (headers: readonly string[], rows: Long) => ChartTable | null,
  { columns }: ChartWords,
  /** What the values are. */
  name: string,
): ChartTable | null {
  if (first['coordinateSystem'] === 'calendar')
    return long([columns.date, name], (one) =>
      items(one['data']).map((entry) => items(valueOf(entry)).slice(0, 2).map(cellOf)),
    );
  const matrix = part(parts(content['matrix'])[0]);
  const isMatrix = first['coordinateSystem'] === 'matrix';
  if (!isMatrix && !isInGrid(first)) return null;
  const { xAxis, yAxis } = isMatrix
    ? { xAxis: part(matrix['x']), yAxis: part(matrix['y']) }
    : axesOf(content, first);
  const [across, down] = [labelsOf(xAxis), labelsOf(yAxis)];
  return long([textOf(xAxis['name']) || columns.x, textOf(yAxis['name']) || columns.y, name], (one) =>
    items(one['data']).map((entry) => {
      const [x, y, value] = items(valueOf(entry));
      return [categoryAt(across, x), categoryAt(down, y), cellOf(value)];
    }),
  );
}

function radarTable(
  content: Part,
  series: readonly Part[],
  words: ChartWords,
  form: TableForm,
): ChartTable | null {
  const shapes = series.flatMap((one) => parts(one['data']));
  const indicators = parts(part(parts(content['radar'])[0])['indicator']);
  if (indicators.length === 0) return null;
  return table(
    [words.columns.name, ...shapes.map((shape, place) => nameOf(shape) || words.series(place + 1))],
    indicators.map((indicator, at) => [
      nameOf(indicator) || textOf(indicator['text']) || null,
      ...shapes.map((shape) => cellOf(items(shape['value'])[at])),
    ]),
    { ...form, category: true },
  );
}

function linkTable(first: Part, { columns }: ChartWords, count: number, form: TableForm): ChartTable | null {
  if (count > 1) return null;
  const nodes = parts(first['data'] ?? first['nodes']);
  const names = new Map(nodes.map((node) => [textOf(node['id']) || nameOf(node), nameOf(node)]));
  const nameFor = (end: unknown): ChartCell =>
    typeof end === 'number' ? nameOf(nodes[end]) || String(end) : names.get(textOf(end)) || cellOf(end);
  const links = parts(first['links'] ?? first['edges']);
  if (links.length === 0)
    return table(
      [columns.name],
      nodes.map((node) => [nameOf(node)]),
      form,
    );
  const weighted = links.some((link) => link['value'] !== undefined);
  return table(
    [columns.from, columns.to, ...(weighted ? [columns.value] : [])],
    links.map((link) => [nameFor(link['source']), nameFor(link['target']), cellOf(link['value'])]),
    form,
  );
}

/** Each part of a tree with the names of the parts around it. */
function branchesOf(entries: readonly unknown[], above: string): (readonly ChartCell[])[] {
  return entries.filter(isPart).flatMap((entry) => {
    const name = above ? `${above} / ${nameOf(entry)}` : nameOf(entry);
    const value = valueOf(entry);
    return [
      [name, cellOf(Array.isArray(value) ? value[0] : value)],
      ...branchesOf(items(entry['children']), name),
    ];
  });
}
