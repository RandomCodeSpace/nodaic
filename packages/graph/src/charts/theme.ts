// The design of the look as values, because the scales and the layout of a chart need numbers and colors.
import type { Tone } from '@nodaic/ui';
import { isDark, mix } from './colors.ts';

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
const toneNames = ['neutral', 'info', 'work', 'success', 'warning', 'attention', 'danger'] as const;
const seriesNames = Array.from({ length: 8 }, (_, at) => `--nd-data-${String(at + 1)}`);

/** `probe` is an empty element with the class `nd-chart-probe`. The browser calculates each color for its scheme. */
export function readTheme(probe: HTMLElement): Theme {
  const style = getComputedStyle(probe);
  const read = (value: string): string => {
    probe.style.setProperty('--nd-chart-probe', value);
    return style.color;
  };
  const color = (name: string): string => read(`var(${name})`);
  // The system gives a page its own colors. The series keep the ones of the look, or nobody could tell two lines apart. They
  // come from the scheme that fits the ground of the system, which can be black in a light look.
  const isForced = matchMedia('(forced-colors: active)').matches;
  if (isForced) probe.style.setProperty('--nd-chart-scheme', isDark(read('Canvas')) ? 'dark' : 'light');
  else probe.style.removeProperty('--nd-chart-scheme');
  const number = (name: string): number => Number.parseFloat(style.getPropertyValue(name)) || 0;
  const found = Object.fromEntries(Object.entries(colors).map(([name, token]) => [name, color(token)]));
  if (isForced) {
    const [ground, text, mark] = ['Canvas', 'CanvasText', 'Highlight'].map(read);
    Object.assign(found, { canvas: ground, float: ground, ink: text, dim: text, axis: text, accent: mark });
    found['grid'] = mix(text ?? '', ground ?? '', 0.35);
    found['chosen'] = mix(mark ?? '', ground ?? '', 0.3);
  }
  const of = (name: keyof typeof colors): string => found[name] ?? '#888888';
  const [neutral = '', info = '', work = '', success = '', warning = '', attention = '', danger = ''] =
    toneNames.map((tone) => color(`--nd-${tone}`));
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
    canvas: of('canvas'),
    float: of('float'),
    floatLine: mix(of('axis'), of('float'), 0.45),
    ink: of('ink'),
    dim: of('dim'),
    grid: of('grid'),
    axis: of('axis'),
    chosen: of('chosen'),
    accent: of('accent'),
    onData: of('onData'),
    tones: { neutral, info, work, success, warning, attention, danger },
    series,
    ramp: [0.14, 0.32, 0.52, 0.74, 1].map((share) => mix(series[0] ?? info, of('canvas'), share)),
  };
  return { ...theme, key: JSON.stringify(theme) };
}
