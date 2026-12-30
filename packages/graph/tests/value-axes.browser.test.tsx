import '../src/styles.css';
import './tall.css';
import { beforeEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { setLook } from '../../ui/tests/setup.ts';
import { Chart, FreeChart, type ChartOption } from '../src/charts/index.ts';
import { ready } from './parts.tsx';

vi.setConfig({ testTimeout: 30_000 });
const slow = { timeout: 10_000 };

beforeEach(async () => {
  await page.viewport(900, 900);
  setLook('paper', 'light');
});

const drawingOf = (root: Element): Element => {
  const svg = root.querySelector('.nd-chart-drawing')?.shadowRoot?.querySelector('div svg');
  if (!svg) throw new Error('There is no drawing.');
  return svg;
};
/** The numbers of the axes, from the start to the end. */
const numbersOf = (root: Element): string[] =>
  [...drawingOf(root).querySelectorAll('text')]
    .map(({ textContent }) => textContent)
    .filter((text) => /^-?[\d,.]+[%M]?$/.test(text));

const names = { type: 'category', data: ['a', 'b', 'c'] };
const bars = (data: readonly number[], more = {}) => ({ type: 'bar', data, ...more });

test.each<[string, ChartOption, string]>([
  ['bars', { xAxis: names, yAxis: {}, series: [bars([4480, 900, 2000])] }, '0 1,000 2,000 3,000 4,000 5,000'],
  [
    'horizontal bars',
    { yAxis: names, xAxis: {}, series: [bars([4480, 900, 2000])] },
    '0 1,000 2,000 3,000 4,000 5,000',
  ],
  [
    'the sum of stacked bars',
    {
      xAxis: names,
      yAxis: {},
      series: [bars([20, 30, 40], { stack: 's' }), bars([10, 20, 45], { stack: 's' })],
    },
    '0 20 40 60 80 100',
  ],
  [
    'the rows of a dataset',
    {
      dataset: {
        source: [
          ['a', 0.31],
          ['b', 0.12],
        ],
      },
      xAxis: { type: 'category' },
      yAxis: {},
      series: [{ type: 'line' }],
    },
    '0 0.1 0.2 0.3 0.4',
  ],
  [
    'values below zero',
    { xAxis: names, yAxis: {}, series: [bars([-120, 150, 30])] },
    '-150 -100 -50 0 50 100 150',
  ],
  ['whole numbers', { xAxis: names, yAxis: { minInterval: 1 }, series: [bars([1, 3, 2])] }, '0 1 2 3 4'],
  ['only zeros', { xAxis: names, yAxis: {}, series: [bars([0, 0, 0])] }, '0 0.25 0.5 0.75 1'],
  [
    'an own end',
    { xAxis: names, yAxis: { max: 7000 }, series: [bars([4480])] },
    '0 1,000 2,000 3,000 4,000 5,000 6,000 7,000',
  ],
  ['a logarithm', { xAxis: names, yAxis: { type: 'log' }, series: [bars([1, 10, 1000])] }, '1 10 100 1,000'],
  [
    'a scale without zero',
    { xAxis: names, yAxis: { scale: true }, series: [{ type: 'line', data: [1010, 1033, 1048] }] },
    '1,010 1,020 1,030 1,040 1,050',
  ],
])('the scale of a free chart: %s', async (_, option, numbers) => {
  const screen = await render(<FreeChart option={option} />);
  await ready(screen.container);
  expect(numbersOf(screen.container).join(' ')).toBe(numbers);
});

test('two axes have the same lines, and a hidden series does not count', async () => {
  const option: ChartOption = {
    legend: { selected: { Large: false } },
    xAxis: names,
    yAxis: [{}, {}],
    series: [
      bars([4480, 900, 2000], { name: 'Runs' }),
      bars([90_000, 2, 3], { name: 'Large' }),
      { type: 'line', name: 'Cost', yAxisIndex: 1, data: [12, 52, 30] },
    ],
  };
  const screen = await render(<FreeChart option={option} />);
  await ready(screen.container);
  const numbers = numbersOf(screen.container);
  expect(numbers).toContain('6,000');
  expect(numbers).not.toContain('100,000');
  const heights = [...drawingOf(screen.container).querySelectorAll('text')]
    .filter(({ textContent }) => numbers.includes(textContent))
    .map((text) => Math.round(text.getBoundingClientRect().top));
  // Each number at one side has a number at the other side at the same height.
  for (const height of heights) expect(heights.filter((one) => Math.abs(one - height) <= 1)).toHaveLength(2);
});

test('the numbers below a narrow chart do not lie on each other', async () => {
  const screen = await render(
    <FreeChart
      option={{
        yAxis: names,
        xAxis: { axisLabel: { formatter: '{value} EUR' } },
        series: [bars([448_000, 9, 20])],
      }}
    />,
  );
  for (const width of [900, 480, 330]) {
    await page.viewport(width, 900);
    await expect
      .poll(() => Math.abs(Number(drawingOf(screen.container).getAttribute('width')) - width), slow)
      .toBeLessThan(60);
    await ready(screen.container);
    const boxes = [...drawingOf(screen.container).querySelectorAll('text')]
      .filter(({ textContent }) => textContent.endsWith('EUR'))
      .map((text) => text.getBoundingClientRect())
      .toSorted((a, b) => a.left - b.left);
    expect(boxes.length).toBeGreaterThanOrEqual(3);
    for (const [at, box] of boxes.entries())
      expect((boxes[at + 1]?.left ?? Infinity) - box.right).toBeGreaterThan(3);
  }
});

const chart = (last: number) => (
  <Chart
    kind="line"
    title="Runs"
    xTitle="Day"
    yTitle="Runs"
    categories={['1', '2']}
    series={[{ name: 'Runs', values: [4480, last] }]}
  />
);

test('a simple chart has the same scale, and does not change it for each new value', async () => {
  const screen = await render(chart(4500));
  await ready(screen.container);
  const scales = new Set<string>();
  for (const last of [4500, 4600, 4720, 4850, 4990]) {
    await screen.rerender(chart(last));
    await new Promise((done) => {
      setTimeout(done, 60);
    });
    scales.add(
      numbersOf(screen.container)
        .filter((text) => !['1', '2'].includes(text))
        .join(' '),
    );
  }
  expect([...scales]).toEqual(['0 1,000 2,000 3,000 4,000 5,000']);
});
