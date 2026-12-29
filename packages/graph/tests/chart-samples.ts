// One option for each type of series and for each coordinate system, as an assistant could write it.
import type { ChartData, ChartOption } from '../src/charts/index.ts';

const months = ['January', 'February', 'March', 'April', 'May', 'June'];
const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const wave = (count: number, size: number, seed = 1): number[] =>
  Array.from({ length: count }, (_, at) =>
    Math.round(size * (1 + 0.6 * Math.sin(at / 3 + seed) + 0.25 * Math.sin(at * 1.7 * seed))),
  );
const dates = (count: number): string[] =>
  Array.from({ length: count }, (_, at) => new Date(Date.UTC(2026, 0, 1 + at)).toISOString().slice(0, 10));

export const simple = {
  line: {
    kind: 'line',
    title: 'Response time',
    xTitle: 'Week',
    yTitle: 'Milliseconds',
    categories: Array.from({ length: 12 }, (_, at) => `Week ${String(at + 1)}`),
    series: [{ name: 'Response time', values: wave(12, 240) }],
  },
  lines: {
    kind: 'line',
    title: 'Requests by region',
    xTitle: 'Day',
    yTitle: 'Requests',
    categories: dates(60),
    series: [
      { name: 'North', values: wave(60, 4200, 1) },
      { name: 'South', values: wave(60, 3100, 2) },
      { name: 'East', values: wave(60, 1900, 3) },
      { name: 'West', values: wave(60, 1200, 4) },
    ],
  },
  bar: {
    kind: 'bar',
    title: 'Runs and faults',
    xTitle: 'Month',
    yTitle: 'Runs',
    categories: months,
    series: [
      { name: 'Runs', values: [120, 180, 150, 210, 260, 240] },
      { name: 'Faults', values: [12, 24, null, 30, 21, 8] },
    ],
  },
  negative: {
    kind: 'bar',
    title: 'Change of the stock',
    xTitle: 'Month',
    yTitle: 'Parts',
    categories: months,
    series: [{ name: 'Change', values: [-120, 80, 150, -40, 60, -10] }],
  },
} as const satisfies Record<string, ChartData>;

const nodes = ['Browser', 'Gateway', 'Accounts', 'Orders', 'Payments', 'Database', 'Cache', 'Queue', 'Mail'];
const links = [
  [0, 1],
  [1, 2],
  [1, 3],
  [3, 4],
  [2, 5],
  [3, 5],
  [3, 6],
  [4, 7],
  [7, 8],
] as const;

const parts = [
  {
    name: 'Application',
    children: [
      { name: 'Pages', value: 42 },
      {
        name: 'Components',
        value: 61,
        children: [
          { name: 'Forms', value: 28 },
          { name: 'Tables', value: 33 },
        ],
      },
      { name: 'Styles', value: 18 },
    ],
  },
  {
    name: 'Server',
    children: [
      { name: 'Routes', value: 24 },
      { name: 'Jobs', value: 31 },
    ],
  },
  {
    name: 'Tests',
    children: [
      { name: 'Browser', value: 38 },
      { name: 'Unit', value: 26 },
    ],
  },
  { name: 'Documents', value: 22 },
];

const grid = days.flatMap((_, y) =>
  Array.from({ length: 12 }, (__, x) => [x, y, Math.round(50 + 45 * Math.sin(x / 2 + y))]),
);

export const free: Record<string, ChartOption> = {
  line: {
    title: { text: 'Memory of two servers', subtext: 'Average of each day' },
    legend: { data: ['Server A', 'Server B'] },
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: dates(30), name: 'Day' },
    yAxis: { type: 'value', name: 'GB', axisLabel: { formatter: '{value} GB' } },
    series: [
      {
        name: 'Server A',
        type: 'line',
        smooth: true,
        areaStyle: {},
        data: wave(30, 12),
        markLine: { data: [{ yAxis: 20, name: 'Limit' }], lineStyle: { color: 'red' } },
      },
      { name: 'Server B', type: 'line', data: wave(30, 8, 2), lineStyle: { type: 'dashed' } },
    ],
  },
  bar: {
    title: { text: 'Results of the runs' },
    legend: {},
    xAxis: { type: 'category', data: months },
    yAxis: { type: 'value' },
    series: [
      {
        name: 'Passed',
        type: 'bar',
        stack: 'all',
        itemStyle: { color: '#4caf50' },
        data: [90, 120, 110, 160, 190, 170],
      },
      {
        name: 'Failed',
        type: 'bar',
        stack: 'all',
        itemStyle: { color: '#f44336' },
        data: [22, 40, 18, 32, 41, 20],
      },
      {
        name: 'Skipped',
        type: 'bar',
        stack: 'all',
        itemStyle: { color: '#9e9e9e' },
        data: [8, 20, 22, 18, 29, 50],
      },
    ],
  },
  barDown: {
    title: { text: 'Time of each check' },
    xAxis: { type: 'value', name: 'Seconds' },
    yAxis: {
      type: 'category',
      data: Array.from({ length: 16 }, (_, at) =>
        at === 3 ? 'A check with a very long name that has no end' : `Check ${String(at + 1)}`,
      ),
    },
    series: [{ name: 'Seconds', type: 'bar', label: { show: true, position: 'right' }, data: wave(16, 40) }],
  },
  pie: {
    title: { text: 'Traffic by source', left: 'center' },
    legend: { orient: 'vertical', left: 'left' },
    series: [
      {
        type: 'pie',
        radius: ['45%', '70%'],
        data: [
          { value: 1048, name: 'Search' },
          { value: 735, name: 'Direct' },
          { value: 580, name: 'Mail' },
          { value: 484, name: 'Partners' },
          { value: 300, name: 'Video' },
        ],
      },
    ],
  },
  scatter: {
    title: { text: 'Size and time of a build' },
    xAxis: { name: 'Size (MB)' },
    yAxis: { name: 'Time (s)' },
    series: ['Linux', 'Windows'].map((name, one) => ({
      name,
      type: 'scatter',
      data: Array.from({ length: 40 }, (_, at) => [
        Math.round(20 + at * 4 + 20 * Math.sin(at * 3 + one)),
        Math.round(30 + at * (2 + one) + 24 * Math.cos(at * 5)),
      ]),
    })),
  },
  effectScatter: {
    title: { text: 'Points that need a look' },
    xAxis: { type: 'category', data: days },
    yAxis: {},
    series: [
      { name: 'Value', type: 'effectScatter', rippleEffect: { scale: 6 }, data: [12, 30, 22, 41, 18] },
    ],
  },
  radar: {
    title: { text: 'Two versions' },
    legend: { data: ['Version 1', 'Version 2'] },
    radar: {
      indicator: [
        { name: 'Speed', max: 100 },
        { name: 'Memory', max: 100 },
        { name: 'Accessibility', max: 100 },
        { name: 'Documentation', max: 100 },
        { name: 'Size', max: 100 },
      ],
    },
    series: [
      {
        type: 'radar',
        areaStyle: {},
        data: [
          { value: [60, 73, 85, 40, 55], name: 'Version 1' },
          { value: [85, 60, 95, 80, 72], name: 'Version 2' },
        ],
      },
    ],
  },
  tree: {
    title: { text: 'The parts of the program' },
    series: [{ type: 'tree', data: [{ name: 'Program', children: parts }] }],
  },
  treemap: { title: { text: 'Size of the parts' }, series: [{ type: 'treemap', data: parts }] },
  sunburst: { title: { text: 'Size of the parts' }, series: [{ type: 'sunburst', data: parts }] },
  boxplot: {
    title: { text: 'Time of a request' },
    xAxis: { type: 'category', data: days },
    yAxis: { name: 'ms' },
    series: [
      {
        name: 'Time',
        type: 'boxplot',
        data: [
          [65, 85, 94, 98, 107],
          [70, 88, 92, 101, 120],
          [60, 72, 81, 95, 110],
          [75, 90, 99, 104, 131],
          [58, 70, 84, 90, 102],
        ],
      },
    ],
  },
  candlestick: {
    title: { text: 'Price of a share' },
    xAxis: { type: 'category', data: dates(24) },
    yAxis: { scale: true },
    series: [
      {
        name: 'Price',
        type: 'candlestick',
        data: wave(24, 60).map((open, at) => {
          const close = wave(24, 60, 1.4)[at] ?? open;
          return [open, close, Math.min(open, close) - 6, Math.max(open, close) + 5];
        }),
      },
    ],
  },
  heatmap: {
    title: { text: 'Work by hour' },
    xAxis: { type: 'category', data: Array.from({ length: 12 }, (_, at) => `${String(at + 8)}:00`) },
    yAxis: { type: 'category', data: days },
    visualMap: { min: 0, max: 100, calculable: true, orient: 'horizontal', left: 'center' },
    series: [{ name: 'Work', type: 'heatmap', label: { show: true }, data: grid }],
  },
  parallel: {
    title: { text: 'Cars' },
    parallelAxis: [
      { dim: 0, name: 'Price' },
      { dim: 1, name: 'Weight' },
      { dim: 2, name: 'Range' },
      { dim: 3, name: 'Class', type: 'category', data: ['Small', 'Medium', 'Large'] },
    ],
    series: [
      {
        name: 'Cars',
        type: 'parallel',
        data: Array.from({ length: 24 }, (_, at) => [
          20 + ((at * 7) % 40),
          900 + ((at * 131) % 900),
          200 + ((at * 57) % 400),
          ['Small', 'Medium', 'Large'][at % 3],
        ]),
      },
    ],
  },
  lines: {
    title: { text: 'Moves between two places' },
    xAxis: { min: 0, max: 100 },
    yAxis: { min: 0, max: 100 },
    series: [
      {
        name: 'Moves',
        type: 'lines',
        coordinateSystem: 'cartesian2d',
        effect: { show: true },
        data: [
          {
            coords: [
              [10, 10],
              [80, 60],
            ],
          },
          {
            coords: [
              [20, 80],
              [90, 20],
            ],
          },
          {
            coords: [
              [10, 40],
              [60, 90],
            ],
          },
        ],
      },
    ],
  },
  graph: {
    title: { text: 'Services' },
    legend: {},
    series: [
      {
        type: 'graph',
        layout: 'force',
        roam: true,
        categories: [{ name: 'Outside' }, { name: 'Service' }, { name: 'Store' }],
        data: nodes.map((name, at) => ({ name, category: at < 1 ? 0 : at < 5 || at === 8 ? 1 : 2 })),
        links: links.map(([source, target]) => ({ source: nodes[source], target: nodes[target] })),
        edgeSymbol: ['none', 'arrow'],
      },
    ],
  },
  sankey: {
    title: { text: 'From the visit to the order' },
    series: [
      {
        type: 'sankey',
        data: ['Search', 'Mail', 'Direct', 'Product', 'Start page', 'Basket', 'Left', 'Order'].map(
          (name) => ({ name }),
        ),
        links: [
          { source: 'Search', target: 'Product', value: 50 },
          { source: 'Search', target: 'Start page', value: 20 },
          { source: 'Mail', target: 'Product', value: 18 },
          { source: 'Direct', target: 'Start page', value: 30 },
          { source: 'Start page', target: 'Product', value: 28 },
          { source: 'Start page', target: 'Left', value: 22 },
          { source: 'Product', target: 'Basket', value: 52 },
          { source: 'Product', target: 'Left', value: 44 },
          { source: 'Basket', target: 'Order', value: 37 },
          { source: 'Basket', target: 'Left', value: 15 },
        ],
      },
    ],
  },
  funnel: {
    title: { text: 'Steps to an order' },
    series: [
      {
        type: 'funnel',
        data: [
          { value: 100, name: 'Visit' },
          { value: 72, name: 'Product' },
          { value: 45, name: 'Basket' },
          { value: 28, name: 'Payment' },
          { value: 21, name: 'Order' },
        ],
      },
    ],
  },
  gauge: {
    title: { text: 'Use of the disk' },
    series: [{ type: 'gauge', detail: { formatter: '{value} %' }, data: [{ value: 68, name: 'Used' }] }],
  },
  pictorialBar: {
    title: { text: 'Trees that we planted' },
    xAxis: { type: 'category', data: days },
    yAxis: {},
    series: [
      {
        name: 'Trees',
        type: 'pictorialBar',
        symbol: 'path://M0,10 L10,10 L5,0 Z',
        symbolRepeat: true,
        symbolSize: [18, 14],
        data: [12, 19, 8, 15, 22],
      },
    ],
  },
  themeRiver: {
    title: { text: 'Topics of the questions' },
    legend: {},
    singleAxis: { type: 'time' },
    series: [
      {
        type: 'themeRiver',
        data: ['Accounts', 'Payments', 'Delivery'].flatMap((name, one) =>
          dates(24).map((date, at) => [date, wave(24, 20, one + 1)[at], name]),
        ),
      },
    ],
  },
  chord: {
    title: { text: 'Calls between the services' },
    legend: {},
    series: [
      {
        type: 'chord',
        data: ['Gateway', 'Accounts', 'Orders', 'Payments'].map((name) => ({ name })),
        links: [
          { source: 'Gateway', target: 'Accounts', value: 40 },
          { source: 'Gateway', target: 'Orders', value: 60 },
          { source: 'Orders', target: 'Payments', value: 35 },
          { source: 'Payments', target: 'Accounts', value: 12 },
        ],
      },
    ],
  },
  polar: {
    title: { text: 'Wind' },
    polar: {},
    angleAxis: { type: 'category', data: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] },
    radiusAxis: {},
    series: [{ name: 'Wind', type: 'bar', coordinateSystem: 'polar', data: [4, 7, 3, 2, 5, 9, 12, 6] }],
  },
  calendar: {
    title: { text: 'Runs of each day' },
    visualMap: { type: 'piecewise', min: 0, max: 40, orient: 'horizontal' },
    calendar: { range: ['2026-01-01', '2026-06-30'] },
    series: [
      {
        type: 'heatmap',
        coordinateSystem: 'calendar',
        data: dates(181).map((date, at) => [date, wave(181, 18)[at]]),
      },
    ],
  },
  matrix: {
    title: { text: 'Tests and browsers' },
    matrix: { x: { data: ['Chromium', 'Firefox', 'WebKit'] }, y: { data: ['Forms', 'Popups', 'Tables'] } },
    visualMap: { min: 0, max: 100 },
    series: [
      {
        type: 'heatmap',
        coordinateSystem: 'matrix',
        label: { show: true },
        data: [
          ['Chromium', 'Forms', 98],
          ['Firefox', 'Forms', 91],
          ['WebKit', 'Forms', 72],
          ['Chromium', 'Popups', 88],
          ['Firefox', 'Popups', 64],
          ['WebKit', 'Popups', 40],
          ['Chromium', 'Tables', 95],
          ['Firefox', 'Tables', 93],
          ['WebKit', 'Tables', 15],
        ],
      },
    ],
  },
  dataset: {
    title: { text: 'Three products' },
    legend: {},
    dataset: {
      source: [
        ['Product', '2024', '2025', '2026'],
        ['Tea', 43, 85, 93],
        ['Milk', 83, 73, 55],
        ['Coffee', 86, 65, 82],
      ],
    },
    xAxis: { type: 'category' },
    yAxis: {},
    series: [{ type: 'bar' }, { type: 'bar' }, { type: 'bar' }],
  },
  time: {
    title: { text: 'Load of the last days' },
    xAxis: { type: 'time' },
    yAxis: { type: 'value', max: 100 },
    dataZoom: [{ type: 'slider' }],
    series: [
      {
        name: 'Load',
        type: 'line',
        data: wave(96, 40).map((value, at) => [Date.UTC(2026, 2, 1, at), value]),
        markArea: { data: [[{ xAxis: Date.UTC(2026, 2, 2) }, { xAxis: Date.UTC(2026, 2, 2, 12) }]] },
        markPoint: { data: [{ type: 'max', name: 'Highest' }] },
      },
    ],
  },
  grids: {
    title: { text: 'Load and memory' },
    grid: [{ bottom: '56%' }, { top: '56%' }],
    xAxis: [
      { type: 'category', data: days, gridIndex: 0 },
      { type: 'category', data: days, gridIndex: 1 },
    ],
    yAxis: [{ gridIndex: 0 }, { gridIndex: 1 }],
    series: [
      { name: 'Load', type: 'line', data: [20, 30, 25, 40, 35] },
      { name: 'Memory', type: 'bar', xAxisIndex: 1, yAxisIndex: 1, data: [5, 6, 8, 7, 9] },
    ],
  },
};
