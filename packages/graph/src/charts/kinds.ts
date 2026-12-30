/* oxlint-disable oxc/no-map-spread -- the foreign option must not change, and each entry gets new fields */
// The design of each type of series in a foreign option. The option is clean here: it has only data and arrangement.
import { faint, halo, pointsOf, textStyle } from './base.ts';
import { mix, onColor } from './colors.ts';
import { isPart, items, nameOf, numberOf, part, parts, textOf, valueOf, type Part } from './json.ts';
import { fitInto, ring, spread, type Point } from './places.ts';
import { largest } from './read.ts';
import { isNarrow, widthOf, type Setting } from './setting.ts';
import type { SeriesType } from './words.ts';

export interface Place {
  setting: Setting;
  /** The color of the series, or of one entry of its data. */
  color: string;
  /** The colors of the entries, in their order. */
  palette: readonly string[];
  /** It is the only series, so it gets the complete place. */
  alone: boolean;
  /** The option has a map from numbers to colors for this series. */
  mapped: boolean;
  /** The number of its values, also if they are in a dataset. */
  count: number;
  /** The space that is not for the drawing, for example for the scale of the colors. */
  bottom: number;
}

type Design = (series: Part, place: Place) => Part;

const off = { disabled: true };
/** What is not connected with the thing below the pointer gets weaker. */
const follow = (focus: string): Part => ({ focus, scale: false, label: {}, itemStyle: { color: 'inherit' } });

/** The data of a series, or nothing if they are in a dataset. */
const listOf = (series: Part): readonly unknown[] | undefined =>
  Array.isArray(series['data']) ? items(series['data']) : undefined;

const fill = (color: string, more: Part = {}): Part => ({ color, borderWidth: 0, ...more });
const own = (series: Part, key: string): Part => part(series[key]);

/** The label of a series: what the option wants to say, in our type. */
function labelFor(series: Part, setting: Setting, color: string, more: Part = {}): Part {
  return { ...more, ...own(series, 'label'), ...textStyle(setting.theme, color), textBorderWidth: 0 };
}

/** Each entry with its color and with a label that is easy to read on it. */
function entries(
  series: Part,
  { palette, setting: { theme } }: Place,
  design: (color: string, entry: Part) => Part,
): Part[] | undefined {
  // The entries of a dataset get their colors from the list of the series.
  if (!Array.isArray(series['data'])) return undefined;
  return items(series['data']).map((entry, at) => {
    const value = isPart(entry) ? entry : { value: entry };
    const color = textOf(own(value, 'itemStyle')['color']) || (palette[at % palette.length] ?? theme.accent);
    return { ...value, ...design(color, value) };
  });
}

const box = (bottom: number, more: Part = {}): Part => ({ left: 8, right: 8, top: 8, bottom, ...more });

/** A line of an option can be dashed, for example for a forecast. */
const lineOf = (series: Part, color: string, width: number): Part => ({
  color,
  width,
  type: own(series, 'lineStyle')['type'] ?? 'solid',
  cap: 'round',
  join: 'round',
  ...(own(series, 'lineStyle')['opacity'] === 0 ? { opacity: 0 } : {}),
});

const line: Design = (series, { setting, color, count }) => {
  const { theme } = setting;
  return {
    ...pointsOf(listOf(series), {
      theme,
      color,
      visible: count,
      width: setting.width,
      sign: series['showSymbol'] === false ? 'none' : textOf(series['symbol']) || undefined,
      connected: series['connectNulls'] === true,
    }),
    lineStyle: lineOf(series, color, theme.line),
    label: labelFor(series, setting, theme.ink, { position: 'top' }),
    areaStyle: isPart(series['areaStyle'])
      ? series['stack']
        ? { color: textOf(own(series, 'areaStyle')['color']) || color, opacity: 0.4 }
        : faint(textOf(own(series, 'areaStyle')['color']) || color)
      : undefined,
    emphasis: off,
  };
};

const bar: Design = (series, { setting, color }) => {
  const { theme } = setting;
  const { position } = own(series, 'label');
  const outside = typeof position === 'string' && !position.startsWith('inside') && position !== 'inner';
  const clear = own(series, 'itemStyle')['opacity'] === 0 || color === 'transparent';
  return {
    barMaxWidth: 40,
    itemStyle: clear
      ? { color: 'transparent', borderWidth: 0 }
      : fill(color, { borderRadius: series['stack'] ? 0 : theme.radius }),
    label: labelFor(series, setting, outside ? theme.ink : onColor(color, theme)),
    data: listOf(series)?.map((entry) => {
      if (!isPart(entry)) return entry;
      const tint = textOf(own(entry, 'itemStyle')['color']);
      if (!tint || outside) return entry;
      return { ...entry, label: { ...own(entry, 'label'), color: onColor(tint, theme) } };
    }),
    // The part of a bar that is not used yet
    showBackground: series['showBackground'] === true,
    backgroundStyle: { color: theme.grid, opacity: 0.6 },
    ...(clear ? { tooltip: { show: false }, silent: true } : {}),
    emphasis: off,
  };
};

/** A size of a sign that an option can have. Larger ones cover the chart. */
const sizeIn = (value: unknown, normal: number, most = 60): unknown => {
  if (Array.isArray(value)) return value.map((one) => Math.min(most, numberOf(one) ?? normal));
  const size = numberOf(value);
  return size === null ? normal : Math.min(most, Math.max(2, size));
};

const scatter: Design = (series, { setting, color }) => {
  const { theme } = setting;
  return {
    symbolSize: sizeIn(series['symbolSize'], 9),
    itemStyle: fill(color, { opacity: 0.8, borderColor: theme.canvas, borderWidth: 1 }),
    label: labelFor(series, setting, theme.ink, { position: 'top' }),
    data: series['data'],
    emphasis: off,
  };
};

const pie: Design = (series, place) => {
  const { setting, alone, bottom } = place;
  const { theme, width, height } = setting;
  const labels = own(series, 'label');
  const inside = textOf(labels['position']).startsWith('inside') || labels['position'] === 'inner';
  const middle = labels['position'] === 'center';
  const shown = labels['show'] !== false && !middle && !(isNarrow(setting) && !inside);
  const room = shown && !inside ? 30 : 8;
  const radius = Math.max(
    20,
    Math.min((height - bottom) / 2 - room, width / 2 - (shown && !inside ? 90 : 8)),
  );
  const given = items(series['radius']);
  const [inner, outer] = [given[0], given[1]].map((one) => Number.parseFloat(textOf(one)));
  // The hole of a ring keeps its share.
  const hole = given.length === 2 && inner && outer ? Math.min(0.8, inner / outer) : 0;
  return {
    ...(alone
      ? { center: ['50%', (height - bottom) / 2 + 4], radius: [radius * hole, radius] }
      : { center: series['center'], radius: series['radius'] }),
    data: entries(series, place, (color) => ({
      itemStyle: fill(color, { borderColor: theme.canvas, borderWidth: 2 }),
      ...(inside ? { label: { color: onColor(color, theme) } } : {}),
    })),
    label: {
      ...labelFor(series, setting, theme.ink),
      show: shown || (middle && labels['show'] !== false),
      overflow: 'truncate',
      ...(alone && shown && !inside ? { width: Math.max(60, width / 2 - radius - 34) } : {}),
    },
    labelLine: {
      show: shown && !inside,
      length: 10,
      length2: 10,
      lineStyle: { color: theme.axis, width: 1 },
    },
    emptyCircleStyle: { color: theme.grid },
    emphasis: off,
  };
};

const funnel: Design = (series, place) => {
  const { setting, alone, bottom } = place;
  const { theme } = setting;
  const { position } = own(series, 'label');
  const outside =
    position === 'outside' || position === 'outer' || position === 'left' || position === 'right';
  return {
    ...(alone ? box(bottom, outside ? { left: '20%', right: '20%' } : {}) : {}),
    gap: 2,
    data: entries(series, place, (color) => ({
      itemStyle: fill(color),
      // The last part ends in a point, so its name has an edge in the same color.
      ...(outside
        ? {}
        : { label: { color: onColor(color, theme), textBorderColor: color, textBorderWidth: 3 } }),
    })),
    label: labelFor(series, setting, theme.ink, { position: 'inside' }),
    labelLine: { show: outside, length: 12, lineStyle: { color: theme.axis, width: 1 } },
    emphasis: off,
  };
};

const radar: Design = (series, place) => {
  const { theme } = place.setting;
  return {
    symbolSize: theme.line * 1.5 + 3,
    data: entries(series, place, (color, entry) => ({
      itemStyle: fill(color),
      lineStyle: lineOf(entry, color, theme.line),
      areaStyle:
        isPart(entry['areaStyle']) || isPart(series['areaStyle']) ? { color, opacity: 0.14 } : undefined,
    })),
    label: labelFor(series, place.setting, theme.ink),
    emphasis: off,
  };
};

/** The names on the first and on the last level of a tree. */
function namesOf(list: readonly unknown[]): string[] {
  return parts(list).flatMap((entry) => {
    const children = items(entry['children']);
    return children.length > 0 ? namesOf(children) : [nameOf(entry)];
  });
}

const tree: Design = (series, { setting, alone, bottom, color }) => {
  const { theme, width } = setting;
  const { orient, layout } = series;
  const across = orient !== 'TB' && orient !== 'BT' && layout !== 'radial';
  const limit = width * 0.3;
  const room = (names: readonly string[]): number =>
    Math.min(limit, Math.max(0, ...names.map((name) => widthOf(name, theme))) + 20);
  const [first, last] = [room(parts(series['data']).map(nameOf)), room(namesOf(items(series['data'])))];
  // A name between two levels ends before the level above it.
  const levels = Math.max(1, depthOf(items(series['data'])) - 1);
  const between = Math.max(36, (width - first - last) / levels - 13);
  const label = (position: string, align: string, most: number): Part => ({
    ...textStyle(theme, theme.ink),
    ...halo(theme),
    ...(across ? { position, align, verticalAlign: 'middle' } : { position: 'top' }),
    overflow: 'truncate',
    width: across ? most : 110,
    distance: 7,
  });
  const [before, after] = orient === 'RL' ? ['right', 'left'] : ['left', 'right'];
  return {
    ...(alone
      ? across
        ? { [before]: first, [after]: last, top: 8, bottom: bottom + 4 }
        : { left: 48, right: 48, top: 28, bottom: bottom + 24 }
      : {}),
    symbol: 'circle',
    symbolSize: 9,
    itemStyle: fill(color),
    lineStyle: { color: theme.axis, width: 1.25, curveness: 0.5 },
    // The name of a branch is above its line, and it ends at its point.
    label: across
      ? { ...label(before, after, between), position: 'top', align: after, distance: 6 }
      : label(before, after, between),
    leaves: { label: label(after, before, limit - 16), emphasis: off },
    nodeScaleRatio: 0.2,
    initialTreeDepth: series['initialTreeDepth'] ?? -1,
    // The name of the first level has the room outside of the drawing.
    data: parts(series['data']).map((entry) => ({
      ...entry,
      label: { width: limit - 16, ...(across ? { position: before, distance: 7 } : {}) },
    })),
    emphasis: off,
  };
};

/** The parts of a tree get the color of the first level, and each lower level is closer to the ground. */
function shades(series: Part, { palette, setting: { theme } }: Place): Part[] {
  const tint = (entry: Part, above: string, level: number): Part => {
    const color = textOf(own(entry, 'itemStyle')['color']) || above;
    const seen = mix(color, theme.canvas, Math.max(0.35, 1 - level * 0.22));
    const children = items(entry['children']);
    return {
      ...entry,
      itemStyle: { color: seen, borderColor: theme.canvas, borderWidth: 1 },
      label: { ...own(entry, 'label'), color: onColor(seen, theme) },
      upperLabel: { color: theme.ink },
      ...(children.length > 0
        ? { children: parts(children).map((child) => tint(child, color, level + 1)) }
        : {}),
    };
  };
  return parts(series['data']).map((entry, at) =>
    tint(entry, palette[at % palette.length] ?? theme.accent, 0),
  );
}

const treemap: Design = (series, place) => {
  const { setting, alone, bottom } = place;
  const { theme } = setting;
  const deep = parts(series['data']).some((entry) => items(entry['children']).length > 0);
  const text = { ...textStyle(theme, theme.ink), textBorderWidth: 0, overflow: 'truncate' };
  const path = deep && own(series, 'breadcrumb')['show'] !== false;
  return {
    ...(alone ? box(path ? bottom + 28 : bottom, { width: undefined, height: undefined }) : {}),
    // The way back to all parts has this name.
    name: textOf(series['name']) || setting.words.reset,
    // A treemap has its own value, so the one for all charts does nothing.
    animation: false,
    // The movement is in `treemap.ts`.
    roam: false,
    scaleLimit: { min: 1, max: largest },
    nodeClick: deep ? 'zoomToNode' : false,
    // After a press, the part has half of the place.
    zoomToNodeRatio: 0.5,
    data: shades(series, place),
    label: { ...labelFor(series, setting, theme.ink), padding: [5, 6], overflow: 'truncate' },
    upperLabel: { ...text, show: deep, height: theme.size + 10, padding: [0, 6] },
    itemStyle: { borderColor: theme.canvas, borderWidth: 1, gapWidth: 1 },
    levels: [
      { itemStyle: { borderColor: theme.canvas, borderWidth: 0, gapWidth: 3 }, upperLabel: { show: false } },
    ],
    breadcrumb: {
      show: path,
      left: 8,
      bottom: bottom - 4,
      height: 22,
      itemStyle: { color: theme.grid, borderWidth: 0, shadowBlur: 0, textStyle: textStyle(theme, theme.ink) },
      emphasis: { itemStyle: { color: theme.grid } },
    },
    emphasis: off,
  };
};

/** The size of a part of a sunburst: its own one, or the sum of its parts. */
const sizeOf = (entry: Part): number =>
  numberOf(entry['value']) ?? parts(entry['children']).reduce((sum, child) => sum + sizeOf(child), 0);
const depthOf = (list: readonly unknown[]): number =>
  parts(list).reduce((most, entry) => Math.max(most, 1 + depthOf(items(entry['children']))), 0);

const sunburst: Design = (series, place) => {
  const { setting, alone, bottom } = place;
  const { theme, width, height } = setting;
  const radius = Math.min(width, height - bottom) / 2 - 8;
  const hole = radius * 0.14;
  const thick = (radius - hole) / Math.max(1, depthOf(items(series['data'])));
  // A name goes along its ring or away from the middle: where it has more room. Without room, only the tooltip has it.
  const turn = (entry: Part, share: number, level: number): Part => {
    const arc = share * 2 * Math.PI * (hole + (level + 0.5) * thick);
    // A straight name on a ring of a small radius would leave the ring at its ends.
    const along = Math.min(arc * 0.86, 2 * (hole + (level + 0.5) * thick));
    const wide = widthOf(nameOf(entry), theme);
    const radial = arc > theme.size + 2 ? thick - 8 : 0;
    const isAlong = thick > theme.size + 4 && (wide <= along || along > radial);
    const room = isAlong ? along : radial;
    const total = sizeOf(entry) || 1;
    return {
      ...entry,
      label: {
        ...own(entry, 'label'),
        rotate: isAlong ? 'tangential' : 'radial',
        width: room,
        show: room > 22 && (wide <= room || room > 40),
      },
      children: Array.isArray(entry['children'])
        ? parts(entry['children']).map((child) => turn(child, (share * sizeOf(child)) / total, level + 1))
        : undefined,
    };
  };
  const all = parts(series['data']).reduce((sum, entry) => sum + sizeOf(entry), 0) || 1;
  return {
    ...(alone ? { center: ['50%', (height - bottom) / 2 + 4], radius: [hole, radius] } : {}),
    data: shades(series, place).map((entry) => turn(entry, sizeOf(entry) / all, 0)),
    levels: [],
    label: { ...labelFor(series, setting, theme.ink), overflow: 'truncate' },
    itemStyle: { borderColor: theme.canvas, borderWidth: 1 },
    emphasis: { focus: 'ancestor', itemStyle: { color: 'inherit' } },
    blur: { itemStyle: { opacity: 0.4 }, label: { opacity: 0.4 } },
  };
};

const boxplot: Design = (series, { setting: { theme }, color }) => ({
  itemStyle: {
    color: mix(color, theme.canvas, 0.2),
    borderColor: color,
    borderWidth: Math.min(2, theme.line),
  },
  boxWidth: [7, 40],
  data: series['data'],
  emphasis: off,
});

const candlestick: Design = (series, { setting: { theme } }) => {
  const style = own(series, 'itemStyle');
  const up = textOf(style['color']) || theme.tones.success;
  const down = textOf(style['color0']) || theme.tones.danger;
  return {
    // A candle that goes up is empty, so its color is not the only sign.
    itemStyle: {
      color: theme.canvas,
      color0: down,
      borderColor: up,
      borderColor0: down,
      borderColorDoji: theme.axis,
    },
    barMaxWidth: 16,
    data: series['data'],
    emphasis: off,
  };
};

const heatmap: Design = (series, { setting }) => {
  const { theme } = setting;
  return {
    itemStyle: { borderColor: theme.canvas, borderWidth: 1 },
    label: { ...labelFor(series, setting, theme.ink), show: own(series, 'label')['show'] === true },
    data: series['data'],
    emphasis: off,
  };
};

const parallel: Design = (series, { setting: { theme }, color }) => {
  const count = items(series['data']).length;
  return {
    lineStyle: { color, width: count > 60 ? 1 : 1.5, opacity: count > 200 ? 0.25 : 0.6 },
    data: series['data'],
    smooth: false,
    emphasis: off,
    inactiveOpacity: 0.08,
    label: { ...textStyle(theme), show: false },
  };
};

const lines: Design = (series, { setting, color }) => ({
  coordinateSystem: series['coordinateSystem'] ?? 'cartesian2d',
  lineStyle: {
    ...lineOf(series, color, setting.theme.line),
    curveness: own(series, 'lineStyle')['curveness'] ?? 0,
    opacity: 0.8,
  },
  symbol: series['symbol'] ?? ['none', 'arrow'],
  symbolSize: 9,
  effect: { show: false },
  label: labelFor(series, setting, setting.theme.ink),
  data: series['data'],
  emphasis: off,
});

/** The width of a line can say how strong a connection is. */
function linksOf(series: Part, theme: Theme): Part[] {
  return parts(series['links'] ?? series['edges']).map((link) => {
    const style = own(link, 'lineStyle');
    return {
      ...link,
      lineStyle: {
        ...style,
        ...(style['width'] === undefined
          ? {}
          : { width: Math.min(8, Math.max(0.5, numberOf(style['width']) ?? 1)) }),
      },
      label: { ...own(link, 'label'), color: theme.dim },
    };
  });
}
type Theme = Setting['theme'];

const graph: Design = (series, place) => {
  const { setting, palette, color, alone, bottom } = place;
  const { theme, width, height } = setting;
  const categories = parts(series['categories']);
  const nodes = parts(series['data'] ?? series['nodes']);
  const links = linksOf(series, theme);
  const labels = own(series, 'label')['show'];
  const named = labels !== false && (nodes.length <= 30 || labels === true);
  const signs = nodes.length > 60 ? 10 : 16;

  const given = nodes.map(({ x, y }): Point | null => {
    const [left, top] = [numberOf(x), numberOf(y)];
    return left === null || top === null ? null : [left, top];
  });
  const byName = new Map(
    nodes.flatMap(
      (node, at) =>
        [
          [textOf(node['id']), at],
          [nameOf(node), at],
        ] as const,
    ),
  );
  const end = (value: unknown): number =>
    typeof value === 'number' ? value : (byName.get(textOf(value)) ?? -1);
  const pairs = links
    .map(({ source, target }): Point => [end(source), end(target)])
    .filter(([a, b]) => a !== b && a >= 0 && b >= 0);
  const frame = {
    left: named ? 36 : 24,
    top: 18,
    width: Math.max(40, width - 48 - (named ? 24 : 0)),
    // A name is below its node.
    height: Math.max(40, height - bottom - (named ? 44 : 28)),
  };
  const all = given.every((one) => one !== null)
    ? given.filter((one) => one !== null)
    : series['layout'] === 'circular'
      ? ring(nodes.length)
      : spread(nodes.length, pairs, frame.width / frame.height);
  const { places, used } = fitInto(all, frame);
  return {
    layout: 'none',
    nodes: undefined,
    edges: undefined,
    ...(alone ? { right: undefined, bottom: undefined, ...used } : {}),
    data: nodes.map((node, at) => {
      const { category } = node;
      const index =
        typeof category === 'number' ? category : categories.findIndex((one) => nameOf(one) === category);
      const tint =
        textOf(own(node, 'itemStyle')['color']) || (index >= 0 ? palette[index % palette.length] : undefined);
      const [x, y] = places[at] ?? [0, 0];
      return {
        ...node,
        x,
        y,
        symbolSize: node['symbolSize'] === undefined ? undefined : sizeIn(node['symbolSize'], signs),
        itemStyle: fill(tint ?? color),
      };
    }),
    links,
    categories: categories.map((category, at) => ({
      ...category,
      itemStyle: { color: palette[at % palette.length] },
    })),
    symbol: series['symbol'] ?? 'circle',
    symbolSize: sizeIn(series['symbolSize'], signs),
    edgeSymbol: series['edgeSymbol'] ?? ['none', 'none'],
    edgeSymbolSize: 8,
    lineStyle: {
      color: theme.axis,
      width: 1.25,
      opacity: 0.8,
      curveness: own(series, 'lineStyle')['curveness'] ?? 0,
    },
    itemStyle: fill(color),
    label: {
      // Below its node, a name lies on fewer lines than beside it.
      ...labelFor(series, setting, theme.ink, { position: 'bottom', distance: 5 }),
      ...halo(theme),
      show: named,
      overflow: 'truncate',
      width: 120,
    },
    edgeLabel: { ...own(series, 'edgeLabel'), ...textStyle(theme), ...halo(theme) },
    roam: false,
    nodeScaleRatio: 0.2,
    draggable: false,
    emphasis: follow('adjacency'),
  };
};

/** The number of columns of a flow: its longest way. */
function columnsOf(nodes: readonly Part[], links: readonly Part[]): number {
  const next = new Map<unknown, unknown[]>();
  const nameFor = (end: unknown): unknown => (typeof end === 'number' ? nameOf(nodes[end]) : end);
  for (const { source, target } of links)
    next.set(nameFor(source), [...(next.get(nameFor(source)) ?? []), nameFor(target)]);
  const found = new Map<unknown, number>();
  const walk = (name: unknown): number => {
    const known = found.get(name);
    if (known !== undefined) return known;
    // A circle is a mistake that ECharts tells. It must only end here.
    found.set(name, 1);
    const size = 1 + (next.get(name) ?? []).reduce<number>((most, one) => Math.max(most, walk(one)), 0);
    found.set(name, size);
    return size;
  };
  return nodes.reduce((most, node) => Math.max(most, walk(nameOf(node))), 1);
}

const sankey: Design = (series, place) => {
  const { setting, palette, alone, bottom } = place;
  const { theme, width, height } = setting;
  const nodes = parts(series['data'] ?? series['nodes']);
  const down = series['orient'] === 'vertical';
  const starts = new Set(parts(series['links'] ?? series['edges']).map(({ source }) => source));
  const color = new Map(
    nodes.map((node, at) => [
      node,
      textOf(own(node, 'itemStyle')['color']) || (palette[at % palette.length] ?? theme.accent),
    ]),
  );
  const last = nodes.filter((node, at) => !starts.has(nameOf(node)) && !starts.has(at));
  // The names of the last column are beside the drawing. The others end before the next column.
  const side = Math.min(width * 0.3, Math.max(0, ...last.map((node) => widthOf(nameOf(node), theme))) + 14);
  const columns = columnsOf(nodes, parts(series['links'] ?? series['edges']));
  const column = (width - side - 20) / Math.max(1, columns - 1) - 18;
  return {
    ...(alone ? { left: 8, right: down ? 8 : side, top: 10, bottom: down ? bottom + 22 : bottom + 4 } : {}),
    nodes: undefined,
    edges: undefined,
    data: nodes.map((node) => ({
      ...node,
      itemStyle: fill(color.get(node) ?? theme.accent),
      ...(last.includes(node) && !down ? { label: { width: Math.max(36, side - 12) } } : {}),
    })),
    links: linksOf(series, theme),
    nodeWidth: 12,
    // Many nodes in one column need less room between them.
    nodeGap: Math.max(3, Math.min(14, (height / Math.max(1, last.length)) * 0.35)),
    levels: [],
    lineStyle: { color: 'source', opacity: 0.28, curveness: 0.5 },
    label: {
      ...labelFor(series, setting, theme.ink),
      position: down ? 'bottom' : 'right',
      overflow: 'truncate',
      width: down ? undefined : Math.max(36, column),
    },
    edgeLabel: { ...own(series, 'edgeLabel'), ...textStyle(theme) },
    draggable: false,
    roam: false,
    emphasis: { ...follow('adjacency'), lineStyle: { opacity: 0.5 } },
  };
};

const gauge: Design = (series, { setting, alone, bottom, color }) => {
  const { theme, width, height } = setting;
  const bands = own(series, 'axisLine')['bands'];
  const radius = Math.min(width / 2, (height - bottom) / 2) - 10;
  const broad = Math.max(8, Math.min(16, radius * 0.12));
  const hasBands = Array.isArray(bands);
  return {
    ...(alone ? { center: ['50%', (height - bottom) / 2 + radius * 0.12], radius } : {}),
    axisLine: {
      roundCap: false,
      lineStyle: { width: broad, color: hasBands ? bands : [[1, theme.grid]] },
    },
    progress: { show: !hasBands, width: broad, itemStyle: { color }, roundCap: false },
    axisTick: { show: false },
    splitLine: { show: false },
    splitNumber: numberOf(series['splitNumber']) ?? (isNarrow(setting) ? 4 : 5),
    axisLabel: { ...own(series, 'axisLabel'), ...textStyle(theme), distance: 10 },
    // The filled part of the ring says the same as a pointer. Between colored parts, the pointer is necessary.
    pointer: {
      show: hasBands && own(series, 'pointer')['show'] !== false,
      width: 4,
      length: '58%',
      itemStyle: { color: theme.ink },
    },
    anchor: {
      show: hasBands,
      showAbove: true,
      size: 10,
      itemStyle: { color: theme.ink, borderWidth: 0, borderColor: theme.ink },
    },
    title: {
      ...textStyle(theme),
      offsetCenter: [0, hasBands ? '80%' : '26%'],
      show: own(series, 'title')['show'] !== false,
    },
    detail: {
      ...own(series, 'detail'),
      ...textStyle(theme, theme.ink),
      fontSize: theme.size * (hasBands ? 1.7 : 2.4),
      fontWeight: theme.strong,
      offsetCenter: [0, hasBands ? '50%' : '-4%'],
      backgroundColor: 'transparent',
      borderWidth: 0,
    },
    data: items(series['data']).map((entry) => {
      const value = isPart(entry) ? entry : { value: entry };
      const tint = textOf(own(value, 'itemStyle')['color']) || color;
      return { ...value, name: textOf(value['name']), itemStyle: { color: tint } };
    }),
    emphasis: off,
  };
};

const pictorialBar: Design = (series, { setting, color }) => ({
  itemStyle: fill(color),
  symbolSize: series['symbolSize'],
  label: labelFor(series, setting, setting.theme.ink),
  data: series['data'],
  emphasis: off,
});

const themeRiver: Design = (series, { setting: { theme } }) => ({
  data: series['data'],
  label: { show: false },
  itemStyle: { borderColor: theme.canvas, borderWidth: 1 },
  boundaryGap: ['4%', '4%'],
  emphasis: off,
});

const chord: Design = (series, place) => {
  const { setting, alone, bottom } = place;
  const { theme, width, height } = setting;
  const labels = !isNarrow(setting);
  const radius = Math.max(
    30,
    Math.min(width / 2 - (labels ? 110 : 8), (height - bottom) / 2 - (labels ? 22 : 8)),
  );
  return {
    ...(alone ? { center: ['50%', (height - bottom) / 2 + 4], radius: [radius - 12, radius] } : {}),
    nodes: undefined,
    edges: undefined,
    // A band takes its color only from one of its ends. ECharts makes it black with a color of its own.
    links: linksOf(series, theme).map((link) => ({ ...link, lineStyle: undefined })),
    data: entries({ ...series, data: series['data'] ?? series['nodes'] }, place, (color) => ({
      itemStyle: fill(color),
    })),
    itemStyle: { borderWidth: 0, borderRadius: 0 },
    lineStyle: { color: 'source', opacity: 0.28, width: 0 },
    label: { ...labelFor(series, setting, theme.ink), show: labels, overflow: 'truncate', width: 96 },
    emphasis: { ...follow('adjacency'), lineStyle: { opacity: 0.55 } },
  };
};

export const kinds: Readonly<Record<SeriesType, Design>> = {
  line,
  bar,
  pie,
  scatter,
  // Its rings move without an end, so a larger sign with a border says the same.
  effectScatter: (series, place) => ({
    ...scatter(series, place),
    type: 'scatter',
    symbolSize: sizeIn(series['symbolSize'], 16),
    itemStyle: {
      color: place.color,
      borderColor: mix(place.color, place.setting.theme.canvas, 0.5),
      borderWidth: 4,
    },
  }),
  radar,
  tree,
  treemap,
  sunburst,
  boxplot,
  candlestick,
  heatmap,
  parallel,
  lines,
  graph,
  sankey,
  funnel,
  gauge,
  pictorialBar,
  themeRiver,
  chord,
};

/** The label of each cell gets a color that is easy to read on it. */
export function cellLabels(series: Part, { theme }: Setting, map: Part, at: number): Part {
  const [min, max] = [numberOf(map['min']) ?? 0, numberOf(map['max']) ?? 100];
  const stops = items(part(map['inRange'])['color']).map(textOf);
  if (own(series, 'label')['show'] !== true || stops.length === 0) return series;
  const last = stops.length - 1;
  return {
    ...series,
    data: items(series['data']).map((entry) => {
      const value = valueOf(entry);
      const number = numberOf(Array.isArray(value) ? value[at] : value);
      if (number === null) return entry;
      const place = Math.min(1, Math.max(0, (number - min) / (max - min || 1))) * last;
      const low = Math.floor(place);
      const ground = mix(stops[Math.min(last, low + 1)] ?? '', stops[low] ?? '', place - low);
      return { ...(isPart(entry) ? entry : { value }), label: { color: onColor(ground, theme) } };
    }),
  };
}
