// The design of what all charts have: the axes, the tooltip and the texts.
import { isPart, part, valueOf, type Part } from './json.ts';
import { rgbOf } from '../color.ts';
import { numbersFor, widthOf, type Setting } from './setting.ts';
import type { Theme } from './theme.ts';

export const textStyle = ({ font, size, weight, dim }: Theme, color = dim): Part => ({
  fontFamily: font,
  fontSize: size,
  fontWeight: weight,
  color,
});

/** A thin edge in the color of the ground, for a text that can be on a line. */
export const halo = ({ canvas }: Theme): Part => ({ textBorderColor: canvas, textBorderWidth: 3 });

const none = { show: false };

/** An axis of values has the lines of the grid. An axis of categories has the line that the data stand on. */
export function axisStyle(theme: Theme, isBase: boolean): Part {
  return {
    axisLine: { show: isBase, lineStyle: { color: theme.axis, width: 1 } },
    axisTick: none,
    minorTick: none,
    minorSplitLine: none,
    splitArea: none,
    splitLine: { show: !isBase, lineStyle: { color: theme.grid, width: 1, type: 'solid' } },
    axisLabel: { ...textStyle(theme), margin: 8, hideOverlap: true },
    nameTextStyle: textStyle(theme),
    nameLocation: 'middle',
    nameGap: 6,
    axisPointer: { label: none },
    triggerEvent: false,
  };
}

/** The tooltip looks as the popups of the look. It is in the drawing, and its text is always only text. */
export function tooltipFor(setting: Setting, trigger: unknown, shadow: boolean): Part {
  const { theme, language } = setting;
  const { full } = numbersFor(language);
  return {
    show: trigger !== 'none',
    trigger,
    renderMode: 'richText',
    confine: true,
    enterable: false,
    transitionDuration: 0,
    backgroundColor: theme.float,
    borderColor: theme.floatLine,
    borderWidth: 1,
    borderRadius: theme.popupRadius,
    padding: [8, 11],
    shadowBlur: 0,
    shadowColor: 'transparent',
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    textStyle: { ...textStyle(theme, theme.ink), textShadowColor: 'transparent' },
    valueFormatter: (value: unknown): string =>
      Array.isArray(value) ? value.map(full).join('  ') : full(value),
    axisPointer: {
      type: shadow ? 'shadow' : 'line',
      animation: false,
      label: none,
      lineStyle: { color: theme.axis, width: 1, type: 'solid' },
      crossStyle: { color: theme.axis, width: 1, type: 'solid' },
      shadowStyle: { color: theme.axis, opacity: 0.14 },
    },
  };
}

/** For each option. Nothing moves, and a color of ECharts itself cannot come in. */
export function common(theme: Theme): Part {
  return {
    animation: false,
    stateAnimation: { duration: 0 },
    backgroundColor: 'transparent',
    color: theme.series,
    textStyle: textStyle(theme),
    hoverLayerThreshold: Infinity,
    progressive: 0,
    aria: { enabled: false },
  };
}

/** Few values have a point each. Many of them make a line restless, and the pointer shows the number. */
const hasPoints = (visible: number, width: number): boolean =>
  visible > 0 && visible <= 24 && visible * 11 < width;

/** The ring around a point, in the color of the ground. */
const rim = 1.5;

const isHole = (entry: unknown): boolean => {
  const value = valueOf(entry);
  return Array.isArray(value)
    ? value.slice(0, 2).some(isHole)
    : value === null || value === undefined || value === '-' || value === '';
};

interface PointsOf {
  theme: Theme;
  color: unknown;
  /** The number of values that a person sees. */
  visible: number;
  /** The width of the chart, in pixels. */
  width: number;
  /** The sign that an option wants. */
  sign?: string | undefined;
  /** The line goes over the holes. */
  connected?: boolean;
}

/** The points of a line: one at each value of a short line, and always one at a value that has no line. */
export function pointsOf(
  data: readonly unknown[] | undefined,
  { theme, color, visible, width, sign = 'circle', connected = false }: PointsOf,
): Part {
  const all = sign !== 'none' && hasPoints(visible, width);
  // An empty sign has a white middle in each scheme.
  const symbol =
    sign === 'none' ? 'circle' : sign.replace(/^empty(.)/, (_, first: string) => first.toLowerCase());
  return {
    symbol: all ? symbol : 'none',
    showSymbol: true,
    showAllSymbol: true,
    // The ring is on the edge of the sign, so half of it is inside.
    symbolSize: theme.line + 3 + rim,
    itemStyle: { color, borderColor: theme.canvas, borderWidth: rim },
    data:
      all || connected
        ? data
        : data?.map((entry, at) =>
            isHole(entry) ||
            (at > 0 && !isHole(data[at - 1])) ||
            (at < data.length - 1 && !isHole(data[at + 1]))
              ? entry
              : { ...(isPart(entry) ? entry : { value: entry }), symbol },
          ),
  };
}

const clearOf = (color: string): string => {
  const rgb = rgbOf(color);
  return rgb ? `rgba(${rgb.map(Math.round).join(',')},0)` : 'transparent';
};

/** The ground below a line that is alone. It ends in nothing at the axis. */
export const faint = (color: string): Part => ({
  color: {
    type: 'linear',
    x: 0,
    y: 0,
    x2: 0,
    y2: 1,
    colorStops: [
      { offset: 0, color },
      // `transparent` is a black without strength, and between the two the color would become grey.
      { offset: 1, color: clearOf(color) },
    ],
  },
  opacity: 0.18,
});

/** Round corners only at the end of a bar. */
export const endOf = (radius: number, end: 'top' | 'bottom' | 'right'): number[] =>
  end === 'top' ? [radius, radius, 0, 0] : end === 'bottom' ? [0, 0, radius, radius] : [0, radius, radius, 0];

/** The edge below a line that goes over bars: the same line, thicker, and in the color of the ground. */
export const edgeOf = (line: Part, { canvas, line: width }: Theme): Part => ({
  ...line,
  id: `edge ${String(line['id'])}`,
  name: undefined,
  z: Number(line['z']) - 0.5,
  silent: true,
  tooltip: { show: false },
  color: canvas,
  // Also below a dashed line, the edge has no gaps.
  lineStyle: { ...part(line['lineStyle']), type: 'solid', color: canvas, width: width + 4 },
  symbolSize: width + 7,
  itemStyle: { color: canvas, borderWidth: 0 },
  label: { show: false },
  areaStyle: undefined,
  markLine: undefined,
  markPoint: undefined,
  markArea: undefined,
});

/** The space around a drawing. */
export const space = 8;

/**
 * The labels and the titles of the axes are inside of these edges. `beyond` is how far the last label of a row can go
 * over the end of its axis. ECharts shows different labels after it made room for them, so it can cut the last one.
 */
export const plot = (bottom = space, beyond = 0): Part => ({
  left: 0,
  right: beyond,
  top: space,
  bottom,
  outerBoundsMode: 'auto',
  // The first number and the end of the lines are at the edges of the title.
  outerBounds: { left: 0, right: 0, top: space - 6, bottom },
  outerBoundsContain: 'all',
  show: false,
});

/** For `plot`: half of the widest label at the end of a row, without half of the place of its category. */
export function beyondEnd(
  labels: readonly string[],
  room: number,
  visible: number,
  setting: Setting,
): number {
  const { theme, width } = setting;
  const widest = labels.slice(-24).reduce((most, label) => Math.max(most, widthOf(label, theme)), 0);
  return Math.max(0, Math.ceil(Math.min(widest, room) / 2 - (width - 60) / visible / 2));
}

/** The parts of the zoom that are not complete, for ECharts. */
export function zoomFor({ axes, ranges }: Setting): Part[] {
  return axes.flatMap(({ id, target, indexes, labels }) => {
    const range = ranges.get(id);
    if (!range) return [];
    const [start, end] = range;
    return [
      {
        type: 'inside',
        id: `zoom-${id}`,
        [target]: [...indexes],
        start,
        end,
        // The values follow the visible categories. Between two number axes, they stay.
        filterMode: labels ? 'filter' : 'none',
        // The wheel and the pointer are ours: a plain wheel must scroll the page.
        disabled: true,
        zoomLock: true,
      },
    ];
  });
}
