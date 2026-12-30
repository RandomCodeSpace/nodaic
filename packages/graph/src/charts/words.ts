import { countText } from '@nodaic/ui/internal';

/** The texts that a chart has of its own. */
export const chartEnglish = {
  axis: (name: string): string => `Range of ${name}`,
  category: 'Category',
  chart: 'Chart',
  /** The columns of the table that `chartTable` makes. */
  columns: {
    close: 'Close',
    date: 'Date',
    from: 'From',
    high: 'High',
    highest: 'Highest',
    low: 'Low',
    lowest: 'Lowest',
    lowerQuarter: 'Lower quarter',
    median: 'Median',
    name: 'Name',
    open: 'Open',
    part: 'Part',
    series: 'Series',
    to: 'To',
    upperQuarter: 'Upper quarter',
    value: 'Value',
    x: 'X',
    y: 'Y',
  },
  controls: 'Zoom',
  empty: 'No data',
  fault: (reason: string): string => `The chart could not be drawn: ${reason}`,
  /** What a screen reader says for each type of series. */
  kinds: {
    line: 'Line chart',
    bar: 'Bar chart',
    pie: 'Pie chart',
    scatter: 'Scatter chart',
    effectScatter: 'Scatter chart',
    radar: 'Radar chart',
    tree: 'Tree',
    treemap: 'Treemap',
    sunburst: 'Sunburst chart',
    boxplot: 'Box plot',
    candlestick: 'Candlestick chart',
    heatmap: 'Heat map',
    parallel: 'Parallel chart',
    lines: 'Chart with lines',
    graph: 'Network',
    sankey: 'Flow diagram',
    funnel: 'Funnel chart',
    gauge: 'Gauge',
    pictorialBar: 'Bar chart',
    themeRiver: 'Stream chart',
    chord: 'Chord diagram',
  },
  legend: 'Series',
  name: (kind: string, title: string, points: string): string =>
    title ? `${kind}: ${title}, ${points}` : `${kind}, ${points}`,
  notLoaded: 'The code for the chart did not load. Load the page again.',
  /** The language of the numbers, for example `de`. Without it, the language of the page counts. */
  numbers: undefined as string | undefined,
  points: (count: number): string => (count === 1 ? '1 point' : `${countText(count)} points`),
  reset: 'Show all',
  row: 'Chosen category',
  series: (place: number): string => `Series ${String(place)}`,
  xAxis: 'horizontal axis',
  yAxis: 'vertical axis',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
};

export type ChartWords = typeof chartEnglish;
/** The types of series that a chart can draw. */
export type SeriesType = keyof ChartWords['kinds'];

export const isSeriesType = (value: unknown): value is SeriesType =>
  typeof value === 'string' && Object.hasOwn(chartEnglish.kinds, value);
