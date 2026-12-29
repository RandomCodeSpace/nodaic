// The design of the look as values, because the scales and the layout of a chart need numbers and colors.
import type { Tone } from '@nodaic/ui';
import { mix } from './colors.ts';

export interface Theme {
  /** Changes with each value. */
  key: string;
  font: string;
  size: number;
  weight: number;
  strong: number;
  /** The width of a line of data. */
  line: number;
  /** The radius of a bar. */
  radius: number;
  popupRadius: number;
  canvas: string;
  float: string;
  floatLine: string;
  ink: string;
  dim: string;
  /** The lines of the grid, and the stronger line of an axis. */
  grid: string;
  axis: string;
  chosen: string;
  accent: string;
  /** A text on a color of the data */
  onData: string;
  tones: Readonly<Record<Tone, string>>;
  series: readonly string[];
  /** From a small number to a large one, in one hue. The first color is near to the ground, in each scheme. */
  ramp: readonly string[];
}

const colors = {
  // An application sets the first one if the chart is not on the canvas.
  canvas: '--nd-graph-ground, var(--nd-canvas)',
  float: '--nd-float',
  ink: '--nd-ink',
  dim: '--nd-dim',
  grid: '--nd-line',
  axis: '--nd-line-strong',
  chosen: '--nd-row-selected',
  accent: '--nd-accent',
  onData: '--nd-on-series',
} as const;
const toneNames = ['neutral', 'info', 'success', 'warning', 'attention', 'danger'] as const;
const seriesNames = Array.from({ length: 8 }, (_, at) => `--nd-series-${String(at + 1)}`);

/** `probe` is an empty element with the class `nd-chart-probe`. The browser calculates each color for its scheme. */
export function readTheme(probe: HTMLElement): Theme {
  const style = getComputedStyle(probe);
  const color = (name: string): string => {
    probe.style.setProperty('--nd-chart-probe', `var(${name})`);
    return style.color;
  };
  const number = (name: string): number => Number.parseFloat(style.getPropertyValue(name)) || 0;
  const found = Object.fromEntries(Object.entries(colors).map(([name, token]) => [name, color(token)]));
  const read = (name: keyof typeof colors): string => found[name] ?? '#888888';
  const [neutral = '', info = '', success = '', warning = '', attention = '', danger = ''] = toneNames.map(
    (tone) => color(`--nd-${tone}`),
  );
  const series = seriesNames.map(color);
  probe.style.removeProperty('--nd-chart-probe');
  const theme = {
    font: style.fontFamily,
    size: Number.parseFloat(style.fontSize) || 12,
    weight: number('--nd-weight') || 400,
    strong: number('--nd-weight-strong') || 650,
    line: number('--nd-chart-line') || 2,
    radius: number('--nd-chart-radius'),
    popupRadius: Number.parseFloat(style.borderTopLeftRadius) || 0,
    canvas: read('canvas'),
    float: read('float'),
    floatLine: mix(read('axis'), read('float'), 0.45),
    ink: read('ink'),
    dim: read('dim'),
    grid: read('grid'),
    axis: read('axis'),
    chosen: read('chosen'),
    accent: read('accent'),
    onData: read('onData'),
    tones: { neutral, info, success, warning, attention, danger },
    series,
    ramp: [0.14, 0.32, 0.52, 0.74, 1].map((share) => mix(series[0] ?? info, read('canvas'), share)),
  };
  return { ...theme, key: JSON.stringify(theme) };
}
