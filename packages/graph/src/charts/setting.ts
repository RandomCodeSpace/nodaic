import type { Range, ZoomAxis } from './read.ts';
import type { Theme } from './theme.ts';
import type { Part } from './json.ts';
import type { ChartWords } from './words.ts';

/** All that a drawing depends on besides its data. */
export interface Setting {
  theme: Theme;
  words: ChartWords;
  width: number;
  height: number;
  /** The language of the numbers. */
  language: string | undefined;
  axes: readonly ZoomAxis[];
  ranges: ReadonlyMap<string, Range>;
  legend: readonly string[];
  hidden: ReadonlySet<string>;
}

export interface Designed {
  /** For ECharts. */
  option: Part;
  /** The color of each name in the legend. */
  colors: ReadonlyMap<string, string>;
  /** The parts of ECharts that this option needs. */
  needs: readonly string[];
}

/** Below this width there is no room for names beside a drawing. */
export const isNarrow = ({ width }: Setting): boolean => width < 480;

let context: CanvasRenderingContext2D | null | undefined;

/** The width of a text in the font of the chart. A very long one is only known to be too wide. */
export function widthOf(text: string, { font, size, weight }: Theme): number {
  context ??= document.createElement('canvas').getContext('2d');
  if (!context) return text.length * size * 0.55;
  context.font = `${String(weight)} ${String(size)}px ${font}`;
  return context.measureText(text.slice(0, 200)).width;
}

/** Cuts a text that is wider than this. */
export function cut(text: string, width: number, theme: Theme): string {
  // A very long text is surely too wide, and to measure it costs much.
  const start = text.length > 200 ? `${text.slice(0, 200)}…` : text;
  if (widthOf(start, theme) <= width) return start;
  let [low, high] = [1, start.length];
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (widthOf(`${start.slice(0, middle)}…`, theme) <= width) low = middle;
    else high = middle - 1;
  }
  return `${start.slice(0, low).trimEnd()}…`;
}

/**
 * A text in several lines, each one not wider than this. The last one is cut if there is more. A word that is too long for
 * a line goes on in the next one.
 */
export function fold(text: string, width: number, theme: Theme, lines: number): string {
  let rest = text.trim();
  const done: string[] = [];
  while (done.length < lines - 1 && widthOf(rest, theme) > width) {
    const part = cut(rest, width, theme).slice(0, -1);
    const space =
      part.length < rest.length && rest[part.length] === ' ' ? part.length : part.lastIndexOf(' ');
    const end = space > 0 ? space : Math.max(1, part.length);
    done.push(rest.slice(0, end).trimEnd());
    rest = rest.slice(end).trimStart();
  }
  return [...done, cut(rest, width, theme)].join('\n');
}

/** The room for the name of a category in a row. A name can have two lines. */
export function namesIn(visible: number, width: number): { room: number; interval: number | 'auto' } {
  const share = (width - 60) / visible - 8;
  // Each name fits its part of the row, so none of them has to go away.
  return share >= 64 ? { room: share, interval: 0 } : { room: 96, interval: 'auto' };
}

export const lineHeightOf = ({ size }: Theme): number => Math.round(size * 1.25);

/** The tooltip has the complete name of a category, in as many lines as it needs. It cannot be wider than the drawing. */
export const fullName = ({ width, theme }: Setting): Part => ({
  label: {
    show: false,
    formatter: ({ value }: { value: unknown }): string =>
      fold(String(value), Math.min(320, width - 48), theme, 6),
  },
});

/** Shows numbers in the language of the page. Large ones are short on an axis. */
export function numbersFor(language: string | undefined): {
  full: (value: unknown) => string;
  short: (value: unknown) => string;
  /** For an axis with a name such as year or id: a whole number gets no sign for thousands. */
  whole: (value: unknown) => string;
} {
  const make = (options: Intl.NumberFormatOptions): Intl.NumberFormat => {
    try {
      return new Intl.NumberFormat(language, options);
    } catch {
      return new Intl.NumberFormat(undefined, options);
    }
  };
  const all = make({ maximumFractionDigits: 6 });
  // A small number keeps some digits, so it never shows as 0.
  const small = make({ maximumSignificantDigits: 4 });
  const compact = make({ notation: 'compact', maximumFractionDigits: 2 });
  const tiny = make({ notation: 'scientific', maximumFractionDigits: 2 });
  const show =
    (format: Intl.NumberFormat) =>
    (value: unknown): string => {
      if (typeof value !== 'number') return typeof value === 'string' && value ? value : '–';
      if (!Number.isFinite(value)) return '–';
      const size = Math.abs(value);
      if (size >= 1e15 || (size > 0 && size < 1e-6)) return tiny.format(value);
      if (size > 0 && size < 0.01) return small.format(value);
      return (size >= 10_000 ? format : all).format(value);
    };
  const [full, short] = [show(all), show(compact)];
  const ungrouped = make({ useGrouping: false, maximumFractionDigits: 0 });
  const whole = (value: unknown): string =>
    Number.isSafeInteger(value) && typeof value === 'number' ? ungrouped.format(value) : full(value);
  return { full, short, whole };
}
