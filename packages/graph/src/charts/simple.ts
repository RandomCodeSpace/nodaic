/* oxlint-disable oxc/no-map-spread -- the foreign option must not change, and each entry gets new fields */
// The option for a simple chart. All of it is ours, so there is nothing to clean.
import { axisStyle, beyondEnd, common, endOf, faint, hasDots, plot, tooltipFor, zoomFor } from './base.ts';
import { colorAlone } from './colors.ts';
import { numberOf, part, type Part } from './json.ts';
import { fold, fullName, lineHeightOf, namesIn, numbersFor, type Designed, type Setting } from './setting.ts';
import type { ChartData } from './types.ts';

/** A scale from zero, or from below the smallest number, to a round number. */
export function scaleFor(values: readonly number[]): { min: number; max: number; interval: number } {
  const low = values.reduce((least, value) => Math.min(least, value), 0);
  const high = values.reduce((most, value) => Math.max(most, value), 0);
  if (low === high) return { min: 0, max: 1, interval: 0.25 };
  const rough = (high - low) / 4;
  const size = 10 ** Math.floor(Math.log10(rough));
  const interval = ([1, 2, 2.5, 5].find((step) => step * size >= rough * 0.999) ?? 10) * size;
  // 0.1 + 0.2 is not 0.3, so the ends are multiples again.
  const round = (count: number): number => Number((count * interval).toPrecision(12));
  return {
    min: round(Math.floor(low / interval + 1e-9)),
    max: round(Math.ceil(high / interval - 1e-9)),
    interval,
  };
}

/** Each number that a chart can draw. */
const drawable = (values: readonly unknown[], count: number): (number | null)[] =>
  Array.from({ length: count }, (_, row) => numberOf(values[row]));

export function designChart(chart: ChartData, setting: Setting): Designed {
  const { theme, width, hidden, ranges } = setting;
  const { categories, kind } = chart;
  const series = chart.series.slice(0, 4);
  const single = series.length === 1;
  const colors = new Map(
    series.map(({ name }, place) => [
      name,
      single ? colorAlone(name, theme) : (theme.series[place] ?? theme.accent),
    ]),
  );
  const shown = series
    .map((one, place) => ({ ...one, place, data: drawable(one.values, categories.length) }))
    .filter(({ name }) => !hidden.has(name));
  const scale = scaleFor(shown.flatMap(({ data }) => data.filter((value) => value !== null)));
  const { short } = numbersFor(setting.language);
  const [from, to] = ranges.get('x0') ?? [0, 100];
  const visible = Math.max(1, (categories.length * (to - from)) / 100);
  const { room, interval } = namesIn(visible, width);
  const style = axisStyle(theme, true);
  const values = axisStyle(theme, false);
  const isBar = (place: number): boolean => kind === 'bar' && place === 0;
  return {
    colors,
    needs: [
      'component/grid',
      'component/tooltip',
      ...new Set(shown.map(({ place }) => (isBar(place) ? 'chart/bar' : 'chart/line'))),
      ...(ranges.size > 0 ? ['component/dataZoomInside'] : []),
    ],
    option: {
      ...common(theme),
      grid: plot(undefined, beyondEnd(categories, room, visible, setting)),
      tooltip: tooltipFor(setting, 'axis', kind === 'bar'),
      dataZoom: zoomFor(setting),
      xAxis: {
        ...style,
        type: 'category',
        data: categories,
        name: chart.xTitle,
        axisPointer: fullName(setting),
        axisLabel: {
          ...part(style['axisLabel']),
          interval,
          lineHeight: lineHeightOf(theme),
          formatter: (value: string) => fold(value, room, theme, 2),
        },
      },
      yAxis: {
        ...values,
        ...scale,
        type: 'value',
        axisLabel: { ...part(values['axisLabel']), formatter: short },
      },
      series: shown.flatMap(({ name, data, place }): Part[] => {
        const color = colors.get(name);
        const all = {
          id: `s${String(place)}`,
          name,
          data,
          color,
          emphasis: { disabled: true },
          z: 3 + place,
        };
        if (isBar(place))
          return [
            {
              ...all,
              type: 'bar',
              barMaxWidth: 40,
              itemStyle: { color, borderRadius: endOf(theme.radius, 'top') },
              // The round corners are at the end of a bar, and not at the line that it stands on.
              data: data.map((value) =>
                value !== null && value < 0
                  ? { value, itemStyle: { borderRadius: endOf(theme.radius, 'bottom') } }
                  : value,
              ),
            },
          ];
        const dots = hasDots(visible, width);
        // A number between two gaps has no line, so it always has its dot.
        const points = data.map((value, row) =>
          dots || value === null || [row - 1, row + 1].some((at) => typeof data[at] === 'number')
            ? value
            : { value, symbol: 'circle' },
        );
        const line: Part = {
          ...all,
          type: 'line',
          data: points,
          symbol: dots ? 'circle' : 'none',
          showAllSymbol: true,
          symbolSize: theme.line * 1.5 + 3,
          lineStyle: { color, width: theme.line, cap: 'round', join: 'round' },
          itemStyle: { color, borderWidth: 0 },
          areaStyle: single ? faint(color ?? theme.accent) : undefined,
        };
        if (kind !== 'bar') return [line];
        // A line in front of bars has a thin edge in the color of the ground, so that it does not get lost in them.
        return [
          {
            ...line,
            id: `edge${String(place)}`,
            name: undefined,
            z: 2.5 + place,
            silent: true,
            tooltip: { show: false },
            color: theme.canvas,
            lineStyle: { ...part(line['lineStyle']), color: theme.canvas, width: theme.line + 4 },
            symbolSize: theme.line * 1.5 + 7,
            itemStyle: { color: theme.canvas, borderWidth: 0 },
          },
          line,
        ];
      }),
    },
  };
}
