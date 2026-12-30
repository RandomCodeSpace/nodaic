/* oxlint-disable oxc/no-map-spread -- the foreign option must not change, and each entry gets new fields */
// The option for a foreign option: its data and its arrangement, with our design.
import {
  axisStyle,
  beyondEnd,
  common,
  edgeOf,
  endOf as cornersAt,
  halo,
  plot,
  space,
  textStyle,
  tooltipFor,
  zoomFor,
} from './base.ts';
import { axisIn, labelIn, paint, pick, plain, seriesIn, tooltipIn, visualIn, type Recolor } from './clean.ts';
import { colorAlone, colorFor } from './colors.ts';
import {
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
import { cellLabels, kinds } from './kinds.ts';
import {
  axesOf,
  contentOf,
  isCategory,
  isClear,
  isHeading,
  isInGrid,
  labelsOf,
  seriesName,
  seriesOf,
  unitsOf,
  valuesIn,
} from './read.ts';
import {
  cut,
  fold,
  fullName,
  isNarrow,
  lineHeightOf,
  namesIn,
  numbersFor,
  widthOf,
  type Designed,
  type Setting,
} from './setting.ts';
import type { ChartOption } from './types.ts';
import { partsIn } from './scale.ts';
import { roomKey, scaleAxes, type AxisRoom } from './value-axes.ts';
import { isSeriesType, type SeriesType } from './words.ts';

const byEntry: ReadonlySet<unknown> = new Set(['pie', 'funnel', 'radar', 'chord', 'graph', 'themeRiver']);
/** These use one color for each part, so the names of a legend do not have it. */
const byPart: ReadonlySet<unknown> = new Set(['treemap', 'sunburst', 'sankey']);

/** The components of an option that has a coordinate system besides a grid. */
const systems = {
  polar: 'component/polar',
  singleAxis: 'component/singleAxis',
  parallel: 'component/parallel',
  calendar: 'component/calendar',
  matrix: 'component/matrix',
  radar: 'component/radar',
} as const;

function known(series: readonly Part[]): SeriesType[] {
  return series.map(({ type }) => {
    if (isSeriesType(type)) return type;
    throw new Error(`The type of series "${textOf(type).slice(0, 40)}" is not known.`);
  });
}

export function designFree(option: ChartOption, setting: Setting): Designed {
  scaleAxes();
  const { theme, words, legend, hidden, ranges, language } = setting;
  const { full, whole } = numbersFor(language);
  const content = contentOf(option);
  const raw = seriesOf(content);
  const types = known(raw);
  const recolor: Recolor = (color) => colorFor(color, theme);

  // A list of colors for all is mostly only design. It counts if each color stays different in the look.
  const given = items(content['color']).map((color) => paint(color, recolor));
  const isClearList = given.length > 0 && given.every(Boolean) && new Set(given).size === given.length;
  const palette: string[] = isClearList ? given.map(textOf) : [...theme.series];
  const paletteAt = (at: number): string => palette[at % palette.length] ?? theme.accent;

  const cleaned = raw.map((one) => seriesIn(one, recolor));
  const named = cleaned.filter((one) => !byEntry.has(one['type']) && !byPart.has(one['type']));
  const colors = new Map<string, string>();
  const names = cleaned.map((one, place) => seriesName(content, one, place, words));
  const colorOf = (one: Part, place: number): string => {
    const own = ['itemStyle', 'lineStyle', 'areaStyle']
      .map((key) => textOf(part(one[key])['color']))
      .find(Boolean);
    const direct = own || (typeof one['color'] === 'string' ? one['color'] : '');
    if (direct) return direct;
    if (named.length === 1 && !isClearList) return colorAlone(names[place] ?? '', theme);
    return paletteAt(place);
  };

  const maps = parts(content['visualMap']).map((map) => visualIn(map, recolor));
  const visual = maps.map((map, at) => visualStyle(map, at, setting));
  const shownMap = maps.some((map) => map['show'] !== false);
  const bottom = shownMap ? 46 : space;
  const alone = cleaned.length === 1;

  const series = cleaned.map((one, place): Part => {
    const type = types[place] ?? 'line';
    const color = colorOf(one, place);
    const name = names[place] ?? '';
    const mapped = maps.some((map) => covers(map, place));
    const own = items(one['color']).map(textOf).filter(Boolean);
    const list = own.length > 0 ? own : palette;
    if (byEntry.has(type))
      entryNames(one, legend).forEach(([entry, tint], at) => {
        if (!colors.has(entry)) colors.set(entry, tint || (list[at % list.length] ?? color));
      });
    else if (legend.includes(name)) colors.set(name, color);
    const designed: Part = {
      ...one,
      id: `s${String(place)}`,
      name,
      color: byEntry.has(type) ? list : color,
      // The entries have their colors in the order of the legend, and this order stays if one of them is hidden.
      ...kinds[type](one, {
        setting,
        color,
        palette: list,
        alone,
        mapped,
        bottom,
        count: valuesIn(content, one),
      }),
      ...(isPart(one['tooltip'])
        ? { tooltip: { ...one['tooltip'], valueFormatter: undefined, ...withUnit(one['tooltip'], full) } }
        : {}),
    };
    if (type === 'bar')
      return {
        ...designed,
        itemStyle: { ...part(designed['itemStyle']), ...cornersOf(content, one, theme) },
      };
    if (type === 'heatmap') {
      const map = visual.find((_, at) => covers(maps[at] ?? {}, place));
      return map
        ? cellLabels(designed, setting, map, one['coordinateSystem'] === 'calendar' ? 1 : 2)
        : designed;
    }
    return designed;
  });
  if (types.includes('themeRiver'))
    palette.splice(0, palette.length, ...legend.map((name) => colors.get(name) ?? theme.accent));

  const marks = cleaned.map((one, place) => marksOf(one, colorOf(one, place), setting));
  const grids = parts(content['grid']);
  const used = raw.filter(isInGrid);
  const needs = new Set<string>(['component/tooltip', ...types.map(moduleOf)]);
  const components = coordinates(content, setting, bottom);
  for (const [key, name] of Object.entries(systems)) if (components[key]) needs.add(name);
  if (used.length > 0) needs.add('component/grid');
  if (visual.length > 0) needs.add('component/visualMap');
  if (hidden.size > 0) needs.add('component/legendPlain');
  if (ranges.size > 0) needs.add('component/dataZoomInside');
  for (const mark of marks) for (const key of Object.keys(mark)) needs.add(`component/${key}`);
  const datasets = parts(content['dataset']).map((set) => ({
    ...pick(
      set,
      'id source sourceHeader dimensions fromDatasetIndex fromDatasetId fromTransformResult transform',
    ),
  }));
  if (datasets.length > 0) needs.add('component/dataset');
  if (datasets.some((set) => 'transform' in set)) needs.add('component/transform');
  const titles = titlesOf(content, setting);
  if (titles.length > 0) needs.add('component/title');

  const tip = tooltipIn(parts(content['tooltip'])[0]);
  const base =
    used.length > 0 &&
    used.length === raw.length &&
    used.every((one) => {
      const { xAxis, yAxis } = axesOf(content, one);
      return (
        ['line', 'bar', 'pictorialBar', 'boxplot', 'candlestick'].includes(textOf(one['type'])) &&
        [xAxis, yAxis].some((axis) => isCategory(axis) || axis['type'] === 'time')
      );
    });
  const [point] = used.map((one) => axesOf(content, one));
  const isPlain = [point?.xAxis, point?.yAxis].map((axis) => isPlainName(textOf(axis?.['name'])));
  const trigger = tip?.['show'] === false ? 'none' : base ? (tip?.['trigger'] ?? 'axis') : 'item';

  return {
    colors,
    needs: [...needs],
    option: {
      ...common(theme),
      ...(content['useUTC'] === true ? { useUTC: true } : {}),
      color: palette,
      title: titles,
      tooltip: {
        ...tooltipFor(setting, trigger, types.includes('bar')),
        // The two numbers of a point have the names of their axes.
        valueFormatter: (value: unknown): string =>
          Array.isArray(value)
            ? value.map((one: unknown, at) => (isPlain[at] ? whole(one) : full(one))).join('  ')
            : full(value),
        ...withUnit(tip, full),
        ...(tip?.['formatter'] ? { formatter: tip['formatter'] } : {}),
      },
      legend:
        hidden.size > 0
          ? {
              show: false,
              data: [...legend],
              selected: Object.fromEntries(legend.map((name) => [name, !hidden.has(name)])),
            }
          : undefined,
      dataset: datasets.length > 0 ? datasets : undefined,
      visualMap: visual.length > 0 ? visual : undefined,
      dataZoom: zoomFor(setting),
      ...components,
      ...(used.length > 0
        ? {
            grid: grids.length > 1 ? gridsIn(grids, setting, bottom) : plot(bottom, endOf(content, setting)),
            xAxis: gridAxes(content, 'xAxis', setting),
            yAxis: gridAxes(content, 'yAxis', setting),
          }
        : {}),
      series: withEdges(
        series.map((one, place) => ({
          ...one,
          markLine: undefined,
          markPoint: undefined,
          markArea: undefined,
          ...marks[place],
        })),
        setting,
        visual.length > 0,
      ),
    },
  };
}

/** The round corners of a bar are at its end, and not at the line that it stands on. With a value below zero, all are round. */
function cornersOf(content: Part, series: Part, { radius }: Setting['theme']): Part {
  const values = items(series['data']).map((entry) => numberOf(valueOf(entry)));
  if (series['stack'] !== undefined || !isInGrid(series) || values.length === 0) return {};
  if (values.some((value) => value === null || value < 0)) return {};
  const { xAxis, yAxis } = axesOf(content, series);
  return { borderRadius: cornersAt(radius, !isCategory(xAxis) && isCategory(yAxis) ? 'right' : 'top') };
}

/**
 * A line in front of bars gets a thin edge in the color of the ground. It is a series of its own at the end of the list,
 * so the places of the others stay.
 */
function withEdges(series: Part[], { theme, hidden }: Setting, isMapped: boolean): Part[] {
  if (isMapped || !series.some(({ type }) => type === 'bar')) return series;
  const isLine = (one: Part): boolean =>
    one['type'] === 'line' &&
    one['stack'] === undefined &&
    Array.isArray(one['data']) &&
    !hidden.has(textOf(one['name'])) &&
    part(one['lineStyle'])['opacity'] !== 0;
  return [
    ...series.map((one) => (isLine(one) ? { z: 4, ...one } : one)),
    ...series.filter(isLine).map((one) => edgeOf({ z: 4, ...one }, theme)),
  ];
}

/** `'{value} ms'` for the numbers of a tooltip. An option without code cannot have a function here. */
function withUnit(tip: Part | undefined, full: (value: unknown) => string): Part {
  const unit = textOf(tip?.['valueFormatter']);
  if (!unit.includes('{value}')) return {};
  const show = (value: unknown): string =>
    numberOf(value) === null ? full(value) : unit.replaceAll('{value}', () => full(value));
  return {
    valueFormatter: (value: unknown): string =>
      Array.isArray(value) ? value.map(show).join('  ') : show(value),
  };
}

const moduleOf = (type: SeriesType): string => `chart/${type === 'effectScatter' ? 'scatter' : type}`;

/** A map of numbers to colors is for all series if it names none. */
function covers(map: Part, place: number): boolean {
  const { seriesIndex } = map;
  if (seriesIndex === undefined || seriesIndex === 'all' || seriesIndex === null) return true;
  return seriesIndex === place || (Array.isArray(seriesIndex) && seriesIndex.includes(place));
}

/** The names of the entries of a series, each with the color that the option gives it. */
function entryNames(series: Part, legend: readonly string[]): (readonly [name: string, color: string])[] {
  const { type } = series;
  if (type === 'themeRiver') return legend.map((name) => [name, '']);
  const list = type === 'graph' ? series['categories'] : (series['data'] ?? series['nodes']);
  const found = parts(list).map(
    (entry) =>
      [
        nameOf(entry),
        textOf(part(entry['itemStyle'])['color']) || textOf(part(entry['lineStyle'])['color']),
      ] as const,
  );
  return found.length > 0 ? found : legend.map((name) => [name, '']);
}

/** The number of categories that are visible, and the room for the label of each one in a row. */
function roomIn(axis: Part, at: number, { width, ranges }: Setting): { visible: number; room: number } {
  const range = ranges.get(`x${String(at)}`);
  const count = labelsOf(axis).length;
  const visible = Math.max(1, range ? (count * (range[1] - range[0])) / 100 : count);
  return { visible, ...namesIn(visible, width) };
}

/** The room that the last label of a row needs. */
function endOf(content: Part, setting: Setting): number {
  const ends = parts(content['xAxis']).map((axis, at) => {
    if (!isCategory(axis)) return axis['type'] === 'time' ? 12 : 0;
    const { visible, room } = roomIn(axis, at, setting);
    return beyondEnd(labelsOf(axis), room, visible, setting);
  });
  return Math.max(0, ...ends);
}

/** One axis of categories shows all labels if they are one below the other. In a row, only those that fit. */
/** The bars stand on such an axis. */
const isRow = (axis: Part): boolean => isCategory(axis) || axis['type'] === 'time';

/** The author says nothing about the scale of this axis. */
const hasNoScale = (axis: Part): boolean =>
  (axis['type'] ?? 'value') === 'value' &&
  ['min', 'max', 'interval', 'maxInterval', 'splitNumber', 'startValue', 'boundaryGap'].every(
    (key) => axis[key] === undefined,
  );

function gridAxes(content: Part, key: 'xAxis' | 'yAxis', setting: Setting): Part[] {
  const { short, whole } = numbersFor(setting.language);
  const { theme, width, height, ranges } = setting;
  const isDown = key === 'yAxis';
  const others = parts(content[isDown ? 'xAxis' : 'yAxis']);
  const list = parts(content[key]);
  // Between two axes of numbers, ECharts makes room for the first and the last bar.
  const hasBars = seriesOf(content).some(({ type }) => type === 'bar');
  // Some drawings can be below each other.
  const rows =
    new Set(parts(content['grid']).map(({ top, bottom }) => `${textOf(top)} ${textOf(bottom)}`)).size || 1;
  // Its name is above the drawing.
  const hasUnits = isDown && unitsOf(content).some(Boolean);
  return (list.length > 0 ? list : [{}]).map((axis, at): Part => {
    const isBase = isCategory(axis);
    const both = isBase && others.every(isCategory);
    // A second axis would draw a second grid over the first one.
    const style = axisStyle(theme, isBase || axis['type'] === 'time');
    const own = axisIn(axis);
    const label = part(own['axisLabel']);
    const count = labelsOf(axis).length;
    const range = ranges.get(`${key === 'xAxis' ? 'x' : 'y'}${String(at)}`);
    const visible = Math.max(1, range ? (count * (range[1] - range[0])) / 100 : count);
    const { room, lines, interval } = isDown
      ? {
          room: Math.min(180, width * 0.38),
          lines: (height - 50) / visible >= 2.6 * theme.size ? 2 : 1,
          interval: (height - 80) / visible >= 14 ? 0 : (label['interval'] ?? 'auto'),
        }
      : { ...namesIn(visible, width), lines: 2 };
    const line = part(style['splitLine']);
    return {
      ...style,
      ...own,
      type: own['type'] ?? (isBase ? 'category' : 'value'),
      ...(hasUnits ? { name: undefined } : {}),
      nameLocation: 'middle',
      splitNumber:
        own['splitNumber'] ??
        (isBase || own['max'] !== undefined || own['min'] !== undefined
          ? undefined
          : isDown
            ? 5
            : Math.max(2, Math.round(width / 110))),
      ...(isBase || range || !hasNoScale(own) || (hasBars && !others.some(isRow))
        ? {}
        : {
            [roomKey]: {
              parts: isDown ? partsIn((height - 50) / rows) : [4, 6],
              free: own['scale'] === true,
              whole: numberOf(own['minInterval']) ?? 0,
              width: isDown ? undefined : width * 0.8,
            } satisfies AxisRoom,
          }),
      axisLine: { ...part(style['axisLine']), show: isBase && !both },
      splitLine: {
        ...line,
        show: line['show'] === true && part(own['splitLine'])['show'] !== false && sameSide(list, axis, at),
      },
      axisLabel: {
        ...part(style['axisLabel']),
        ...label,
        // After a zoom, the ends of an axis are not round.
        ...(range && !isBase ? { showMinLabel: false, showMaxLabel: false } : {}),
        ...(isBase
          ? {
              interval: isDown ? interval : (label['interval'] ?? interval),
              lineHeight: lineHeightOf(theme),
              ...(label['formatter']
                ? {}
                : { formatter: (value: string) => fold(value, room, theme, lines) }),
            }
          : label['formatter'] || own['type'] === 'time'
            ? {}
            : { formatter: isPlainName(textOf(axis['name'])) ? whole : short }),
      },
      ...(isBase ? { axisPointer: fullName(setting) } : {}),
    };
  });
}

const shareOf = (value: unknown, size: number): number => {
  const text = textOf(value);
  return text.endsWith('%') ? Number.parseFloat(text) / 100 : (numberOf(value) ?? 0) / size;
};
/** The number of the row or the column for each place. Places that are nearly equal are one. */
const steps = (places: readonly number[]): number[] => {
  const sorted = [...new Set(places)].toSorted((a, b) => a - b);
  const starts = sorted.filter((place, at) => at === 0 || place - (sorted[at - 1] ?? 0) > 0.12);
  return places.map((place) => starts.filter((start) => start <= place).length - 1);
};

/** Several grids get equal places, in the rows and the columns of the option. */
function gridsIn(grids: readonly Part[], { width, height }: Setting, bottom: number): Part[] {
  const columns = steps(grids.map((grid) => shareOf(grid['left'], width)));
  const rows = steps(grids.map((grid) => shareOf(grid['top'], height)));
  const [across, down] = [Math.max(...columns) + 1, Math.max(...rows) + 1];
  if (new Set(grids.map((_, at) => `${String(columns[at])} ${String(rows[at])}`)).size < grids.length)
    return grids.map((grid) => ({
      ...pick(grid, 'id left right top bottom width height'),
      outerBoundsMode: 'auto',
      outerBoundsContain: 'all',
    }));
  const [cell, line] = [width / across, (height - bottom) / down];
  return grids.map((grid, at) => ({
    ...pick(grid, 'id'),
    ...plot(),
    outerBoundsMode: 'same',
    outerBounds: undefined,
    right: undefined,
    bottom: undefined,
    left: (columns[at] ?? 0) * cell + space,
    top: (rows[at] ?? 0) * line + space,
    width: cell - 2 * space,
    height: line - 2 * space,
  }));
}

/** True for the first axis of its grid. */
function sameSide(list: readonly Part[], axis: Part, at: number): boolean {
  return list.findIndex((one) => (one['gridIndex'] ?? 0) === (axis['gridIndex'] ?? 0)) === at;
}

/** Everything that places data and is not a grid. */
function coordinates(content: Part, setting: Setting, bottom: number): Part {
  const { theme, width, height } = setting;
  const text = textStyle(theme);
  const { short } = numbersFor(setting.language);
  const middle = [width / 2, (height - bottom) / 2 + 4];
  const result: Part = {};
  const has = (key: string): boolean => parts(content[key]).length > 0;
  const each = (key: string, design: (one: Part, at: number, count: number) => Part): void => {
    const list = parts(content[key]);
    if (list.length > 0) result[key] = list.map((one, at) => design(one, at, list.length));
  };
  const axis = (one: Part, isBase = isCategory(one)): Part => {
    const own = axisIn(one);
    const style = axisStyle(theme, isBase);
    const label = part(own['axisLabel']);
    return {
      ...style,
      ...own,
      axisLabel: {
        ...part(style['axisLabel']),
        ...label,
        ...(isBase || label['formatter'] || own['type'] === 'time' ? {} : { formatter: short }),
      },
      splitLine: style['splitLine'],
    };
  };

  if (has('polar') || has('angleAxis') || has('radiusAxis')) {
    const list = parts(content['polar']);
    const radius = Math.min(width, height - bottom) / 2 - 30;
    result['polar'] = (list.length > 0 ? list : [{}]).map((one) =>
      list.length > 1 ? pick(one, 'id center radius') : { center: middle, radius: Math.max(40, radius) },
    );
    each('angleAxis', (one) => ({
      ...axis(one),
      axisLine: { show: true, lineStyle: { color: theme.grid } },
    }));
    each('radiusAxis', (one) => {
      const style = axis(one);
      // The numbers are on the data.
      return {
        ...style,
        z: 10,
        splitNumber: style['splitNumber'] ?? 3,
        nameLocation: 'end',
        axisLabel: { ...part(style['axisLabel']), ...halo(theme) },
      };
    });
  }
  each('singleAxis', (one, _, count) => ({
    ...axis(one, true),
    ...(count > 1
      ? {}
      : { left: 24, right: 24, top: 12, bottom: bottom + 26, width: undefined, height: undefined }),
  }));
  if (has('parallelAxis')) {
    // The names of the last axis are at its right side.
    const last = labelsOf(parts(content['parallelAxis']).at(-1) ?? {});
    const lastNames = Math.max(44, ...last.map((name) => Math.min(width * 0.25, widthOf(name, theme)) + 16));
    each('parallelAxis', (one, at, count) => ({
      ...axis(one),
      z: 10,
      axisLabel: { ...part(axis(one)['axisLabel']), ...halo(theme) },
      name: cut(textOf(one['name']), Math.max(48, (width - 60) / count), theme),
      dim: numberOf(one['dim']) ?? at,
      axisLine: { show: true, lineStyle: { color: theme.axis, width: 1 } },
      splitLine: { show: false },
      nameLocation: 'end',
      nameGap: 12,
      areaSelectStyle: {
        width: 16,
        borderWidth: 1,
        borderColor: theme.accent,
        color: theme.accent,
        opacity: 0.25,
      },
    }));
    result['parallel'] = {
      left: 36,
      right: lastNames,
      top: 32,
      bottom: bottom + 8,
      layout: 'horizontal',
      axisExpandable: false,
    };
  }
  each('radar', (one, _, count) => {
    // The names need their room at the sides. On a phone they are shorter.
    const names = isNarrow(setting) ? 64 : 110;
    const radius = Math.min((height - bottom) / 2 - 26, width / 2 - names - 12);
    return {
      ...pick(one, 'id shape startAngle splitNumber scale'),
      ...(count > 1 ? pick(one, 'center radius') : { center: middle, radius: Math.max(40, radius) }),
      indicator: parts(one['indicator']).map((entry) => ({
        ...pick(entry, 'max min'),
        name: textOf(entry['name']) || textOf(entry['text']),
      })),
      axisName: { ...text, overflow: 'truncate', width: names },
      axisNameGap: 8,
      axisLine: { lineStyle: { color: theme.grid } },
      splitLine: { lineStyle: { color: theme.grid } },
      splitArea: { show: false },
      axisLabel: { show: false },
      axisTick: { show: false },
    };
  });
  each('calendar', (one, at, count) => {
    const down = one['orient'] === 'vertical';
    const day = part(one['dayLabel']);
    const month = part(one['monthLabel']);
    const share = (height - bottom) / count;
    return {
      ...pick(one, 'id range orient'),
      ...(down
        ? { left: 44, right: 12, top: 28, bottom: bottom + 8 }
        : { left: 40, right: 12, top: at * share + 28, height: share - 36 }),
      cellSize: 'auto',
      itemStyle: { color: 'transparent', borderColor: theme.grid, borderWidth: 1 },
      splitLine: { show: true, lineStyle: { color: theme.axis, width: 1 } },
      dayLabel: { ...pick(day, 'show firstDay nameMap'), ...text },
      monthLabel: { ...pick(month, 'show nameMap'), ...text },
      yearLabel: { show: count > 1, ...text, margin: 24 },
    };
  });
  each('matrix', (one) => {
    const cells = {
      itemStyle: { color: 'transparent', borderColor: theme.grid, borderWidth: 1 },
      label: text,
    };
    const side = (value: unknown): Part => {
      const own = part(value);
      return {
        ...pick(own, 'show data levelSize'),
        ...cells,
        dividerLineStyle: { color: theme.axis, width: 1 },
      };
    };
    return {
      left: 8,
      right: 8,
      top: 8,
      bottom,
      x: side(one['x']),
      y: side(one['y']),
      body: { ...cells, data: bodyOf(one['body'], text) },
      corner: { ...cells, data: bodyOf(one['corner'], text) },
      backgroundStyle: { color: 'transparent', borderColor: theme.grid, borderWidth: 1 },
      borderZ2: 0,
    };
  });
  return result;
}

const bodyOf = (value: unknown, text: Part): unknown => {
  const cells = parts(part(value)['data']);
  return cells.length > 0
    ? cells.map((cell) => ({ ...pick(cell, 'coord value mergeCells'), label: text }))
    : undefined;
};

/** The scale of the colors is in a row below the drawing. */
function visualStyle(map: Part, at: number, { theme, width, language }: Setting): Part {
  const text = textStyle(theme);
  const inRange = part(map['inRange']);
  const colors = items(inRange['color']).map(textOf);
  const wants = colors.length > 0 || Object.keys(inRange).length === 0;
  const pieces = parts(map['pieces']);
  const isSteps = map['type'] === 'piecewise' || pieces.length > 0 || Array.isArray(map['categories']);
  const { short } = numbersFor(language);
  // All steps are in one row, so each one gets its part of the width.
  const count = pieces.length || items(map['categories']).length || (numberOf(map['splitNumber']) ?? 5);
  const room = (width - 24) / Math.max(1, count);
  const sign = room < 70 ? 8 : 14;
  const step = (low: unknown, high?: unknown): string => {
    const [from, to] = [numberOf(low), numberOf(high)];
    if (high === undefined) return cut(short(low), room - sign - 12, theme);
    const said =
      from === null ? `< ${short(high)}` : to === null ? `> ${short(low)}` : `${short(low)}–${short(high)}`;
    return cut(said, room - sign - 12, theme);
  };
  const kept = colors.filter((color, place) => place === 0 || color !== colors[place - 1]);
  // Different hues have a meaning, for example from bad to good. Steps of one hue are our own ramp.
  const hues = kept.filter((color) => color !== theme.tones.neutral && !isClear(color));
  const ramp = isPart(inRange['color']) ? inRange['color'] : hues.length > 1 ? kept : theme.ramp;
  return {
    ...map,
    type: isSteps ? 'piecewise' : 'continuous',
    orient: 'horizontal',
    left: 'center',
    bottom: 2 + at * 24,
    padding: 0,
    itemWidth: isSteps ? sign : 12,
    itemHeight: isSteps ? 12 : Math.min(180, width * 0.4),
    itemGap: room < 70 ? 6 : 14,
    itemSymbol: 'roundRect',
    textGap: isSteps && room < 70 ? 4 : 8,
    textStyle: text,
    formatter: map['formatter'] ?? (isSteps ? step : short),
    // Without words at its ends, the scale says its numbers.
    text:
      map['text'] ??
      (isSteps || map['calculable'] === true
        ? undefined
        : [short(map['max'] ?? 200), short(map['min'] ?? 0)]),
    inRange: { ...inRange, ...(wants ? { color: ramp } : {}) },
    outOfRange: { color: textOf(items(part(map['outOfRange'])['color'])[0]) || theme.grid },
    pieces:
      pieces.length > 0
        ? pieces.map((piece) =>
            piece['label'] === undefined
              ? piece
              : { ...piece, label: cut(textOf(piece['label']), room - sign - 12, theme) },
          )
        : undefined,
    controller: { inRange: {}, outOfRange: { color: theme.grid } },
    contentColor: theme.accent,
    inactiveColor: theme.grid,
    borderWidth: 0,
    borderColor: 'transparent',
    backgroundColor: 'transparent',
    handleStyle: { color: theme.ink, borderColor: theme.canvas, borderWidth: 1 },
    indicatorStyle: {
      borderColor: theme.canvas,
      borderWidth: 1,
      shadowBlur: 0,
      shadowOffsetX: 0,
      shadowOffsetY: 0,
    },
    hoverLink: false,
  };
}

/** Lines, points and areas that mark something in the data */
function marksOf(series: Part, color: string, { theme }: Setting): Part {
  const text = { ...textStyle(theme, theme.ink), textBorderWidth: 0 };
  const result: Part = {};
  const tint = (key: string, style: string): string => {
    const mark = part(series[key]);
    return textOf(part(mark[style])['color']) || textOf(part(mark['itemStyle'])['color']);
  };
  if (isPart(series['markLine'])) {
    const mark = series['markLine'];
    result['markLine'] = {
      data: mark['data'],
      precision: mark['precision'] ?? 2,
      silent: true,
      symbol: 'none',
      lineStyle: {
        color: tint('markLine', 'lineStyle') || theme.dim,
        width: 1.5,
        type: part(mark['lineStyle'])['type'] ?? 'dashed',
      },
      label: { ...labelIn(mark['label']), ...text, position: 'insideEndTop' },
      emphasis: { disabled: true },
    };
  }
  if (isPart(series['markPoint'])) {
    const mark = series['markPoint'];
    result['markPoint'] = {
      data: mark['data'],
      symbol: 'circle',
      symbolSize: 11,
      silent: true,
      itemStyle: {
        color: theme.canvas,
        borderColor: tint('markPoint', 'itemStyle') || color,
        borderWidth: 3,
      },
      label: { ...labelIn(mark['label']), ...text, position: 'top', distance: 6, fontWeight: theme.strong },
      emphasis: { disabled: true },
    };
  }
  if (isPart(series['markArea'])) {
    const mark = series['markArea'];
    result['markArea'] = {
      data: mark['data'],
      silent: true,
      itemStyle: { color: tint('markArea', 'itemStyle') || theme.tones.neutral, opacity: 0.14 },
      label: { ...labelIn(mark['label']), ...text, position: 'insideTop' },
      emphasis: { disabled: true },
    };
  }
  return result;
}

/** The titles that are not above the chart, for example the number in a ring or the name of each of two pies. */
function titlesOf(content: Part, { theme, height, width }: Setting): Part[] {
  const pie = seriesOf(content).length === 1 && seriesOf(content)[0]?.['type'] === 'pie';
  return parts(content['title'])
    .filter((title, at) => title['show'] !== false && !isHeading(title, at))
    .map((title) => ({
      ...pick(title, 'left right top bottom textAlign textVerticalAlign'),
      // The middle of a ring is not always the middle of the option.
      ...(pie
        ? {
            left: width / 2 - 2,
            top: height / 2 - theme.size,
            right: undefined,
            bottom: undefined,
            textAlign: 'center',
          }
        : {}),
      text: plain(title['text']),
      subtext: plain(title['subtext']),
      itemGap: 4,
      padding: 0,
      textStyle: {
        ...textStyle(theme, theme.ink),
        fontSize: pie ? theme.size * 1.5 : theme.size,
        fontWeight: theme.strong,
      },
      subtextStyle: textStyle(theme),
      triggerEvent: false,
    }));
}
