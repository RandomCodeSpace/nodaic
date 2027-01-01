import type { NativeProps, Tone } from '@nodaic/ui';
import type { Name } from '@nodaic/ui/internal';
import type { ChartView } from './view.ts';
import type { ChartWords } from './words.ts';

export type ChartKind = 'line' | 'bar';

export interface ChartSeries {
  /** It is in the legend and in the tooltip, and gives a single series its color. */
  name: string;
  /** One number for each category. `null` is a gap. */
  values: readonly (number | null)[];
  /** The color of a meaning, for example `danger` for what failed. Without it, the series gets a color of the data. */
  tone?: Tone | undefined;
}

/** One to four series. A list from a server has any length for TypeScript, and the chart then draws the first four. */
export type FewSeries<Series extends readonly ChartSeries[]> = number extends Series['length']
  ? Series
  : Series['length'] extends 1 | 2 | 3 | 4
    ? Series
    : 'A chart has 1 to 4 series';

/** A simple chart: numbers for each category. */
export interface ChartData<
  Title extends string = string,
  Series extends readonly ChartSeries[] = readonly ChartSeries[],
> {
  /** `line` draws all series as lines. `bar` draws the first one as bars and the others as lines. */
  kind: ChartKind;
  title: Name<Title>;
  /** The title of the horizontal axis. */
  xTitle: string;
  /** The title of the vertical axis, with the unit. */
  yTitle: string;
  /** The labels of the horizontal axis. Each one must be different. */
  categories: readonly string[];
  series: Series & FewSeries<Series>;
}

/**
 * An option object of ECharts that nobody checked, for example from an assistant. It is only data: a function, HTML, a
 * picture and a link do nothing, and the look gives the design.
 */
export type ChartOption = Readonly<Record<string, unknown>>;

export interface ChartFault {
  /** `library`: the code of the charts did not load. `option`: the chart cannot be drawn. */
  kind: 'library' | 'option';
  /** The first line of the reason, in English. */
  message: string;
}

export interface ChartBase extends Omit<NativeProps<'figure'>, 'children' | 'title' | 'onSelect'> {
  /** The chart shows its title above the drawing. With this, only a screen reader says it. */
  hideTitle?: boolean;
  /** Connects the chart with its `ChartControls`. Make it with `useChartView`. */
  view?: ChartView;
  /** Runs if the chart cannot be drawn. The chart also says it. */
  onFault?: (fault: ChartFault) => void;
  /** Your texts, for a different language. */
  words?: Partial<ChartWords>;
}

/** The application keeps the chosen row. */
export type ChartChoice =
  | { selected?: never; onSelectedChange?: never }
  | {
      /** The place of the chosen category, from 0. The chart marks it. */
      selected: number | null;
      /** Runs when the user presses a category, or moves to it with the arrow keys. */
      onSelectedChange: (row: number) => void;
    };
