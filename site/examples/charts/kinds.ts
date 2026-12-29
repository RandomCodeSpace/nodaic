import type { ChartOption } from '@nodaic/graph/charts';

const months = ['January', 'February', 'March', 'April', 'May', 'June'];
const hours = Array.from({ length: 12 }, (_, at) => `${String(at + 8)}:00`);
const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

const parts = [
  {
    name: 'Application',
    children: [
      { name: 'Pages', value: 42 },
      { name: 'Forms', value: 28 },
      { name: 'Tables', value: 33 },
    ],
  },
  {
    name: 'Server',
    children: [
      { name: 'Routes', value: 24 },
      { name: 'Jobs', value: 31 },
    ],
  },
  { name: 'Tests', value: 64 },
  { name: 'Documents', value: 22 },
];

/** The options are as an assistant could write them: with colors, but without a design. */
export const kinds: Record<string, ChartOption> = {
  'Bars that add up': {
    title: { text: 'Results of the runs' },
    xAxis: { type: 'category', data: months },
    yAxis: {},
    series: [
      { name: 'Passed', type: 'bar', stack: 'all', color: '#4caf50', data: [90, 120, 110, 160, 190, 170] },
      { name: 'Failed', type: 'bar', stack: 'all', color: '#f44336', data: [22, 40, 18, 32, 41, 20] },
      { name: 'Skipped', type: 'bar', stack: 'all', color: '#9e9e9e', data: [8, 20, 22, 18, 29, 50] },
    ],
  },
  Ring: {
    title: { text: 'Visits by source' },
    series: {
      type: 'pie',
      radius: ['45%', '70%'],
      data: [
        { name: 'Search', value: 1048 },
        { name: 'Direct', value: 735 },
        { name: 'Mail', value: 580 },
        { name: 'Partners', value: 484 },
      ],
    },
  },
  Points: {
    title: { text: 'Size and time of a build' },
    xAxis: { name: 'Size (MB)' },
    yAxis: { name: 'Time (s)' },
    series: {
      name: 'Builds',
      type: 'scatter',
      data: Array.from({ length: 60 }, (_, at) => [
        Math.round(20 + at * 3 + 24 * Math.sin(at * 3)),
        Math.round(30 + at * 2 + 24 * Math.cos(at * 5)),
      ]),
    },
  },
  'Heat map': {
    title: { text: 'Work by hour' },
    xAxis: { type: 'category', data: hours },
    yAxis: { type: 'category', data: days },
    visualMap: { min: 0, max: 100 },
    series: {
      name: 'Work',
      type: 'heatmap',
      data: days.flatMap((_, y) => hours.map((__, x) => [x, y, Math.round(50 + 45 * Math.sin(x / 2 + y))])),
    },
  },
  Flow: {
    title: { text: 'From the visit to the order' },
    series: {
      type: 'sankey',
      data: ['Search', 'Mail', 'Product', 'Basket', 'Left', 'Order'].map((name) => ({ name })),
      links: [
        { source: 'Search', target: 'Product', value: 70 },
        { source: 'Mail', target: 'Product', value: 26 },
        { source: 'Product', target: 'Basket', value: 52 },
        { source: 'Product', target: 'Left', value: 44 },
        { source: 'Basket', target: 'Order', value: 37 },
        { source: 'Basket', target: 'Left', value: 15 },
      ],
    },
  },
  Treemap: { title: { text: 'Size of the parts' }, series: { type: 'treemap', data: parts } },
  Radar: {
    title: { text: 'Two versions' },
    radar: {
      indicator: ['Speed', 'Memory', 'Access', 'Documents', 'Size'].map((name) => ({ name, max: 100 })),
    },
    series: {
      type: 'radar',
      data: [
        { name: 'Version 1', value: [60, 73, 85, 40, 55] },
        { name: 'Version 2', value: [85, 60, 95, 80, 72] },
      ],
    },
  },
  Gauge: {
    title: { text: 'Use of the disk' },
    series: { type: 'gauge', detail: { formatter: '{value} %' }, data: [{ name: 'Used', value: 68 }] },
  },
  'A mistake': { title: { text: 'A type that is not there' }, series: { type: 'globe', data: [1] } },
};
