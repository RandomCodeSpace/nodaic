import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { color, contrast, hueOf as hueInHsl, readLook, type Rgba } from '../../ui/tests/look.ts';
import {
  Chart,
  ChartControls,
  chartTable,
  type ChartOption,
  type ChartSeries,
  FreeChart,
  useChartView,
  type ChartFormat,
} from '../src/charts/index.ts';
import { pointsOf } from '../src/charts/base.ts';
import { isPlainName } from '../src/charts/json.ts';
import { numbersFor } from '../src/charts/setting.ts';
import { plain, seriesIn, template, visualIn } from '../src/charts/clean.ts';
import { colorFor, colorsOf, hash, hex, onColor } from '../src/charts/colors.ts';
import { rgbOf } from '../src/color.ts';
import { isHelper, readOption } from '../src/charts/read.ts';
import { partsIn, scaleFor, scalesFor } from '../src/charts/scale.ts';
import type { Theme } from '../src/charts/theme.ts';
import { ViewStore } from '../src/charts/view.ts';
import { chartEnglish as words } from '../src/charts/words.ts';
import { free, simple } from './chart-samples.ts';

const looks = ['paper', 'transit'].flatMap((look) =>
  (['light', 'dark'] as const).map((scheme) => [look, scheme] as const),
);

const rgb = ([red, green, blue]: Rgba): [number, number, number] => [red, green, blue];

function themeOf(look: string, scheme: 'light' | 'dark'): Theme {
  const values = readLook(look);
  const read = (name: string): string => hex(rgb(color(values, name, scheme)));
  return {
    key: '',
    font: 'sans-serif',
    size: 12,
    weight: 400,
    strong: 650,
    line: 2,
    radius: 2,
    popupRadius: 8,
    canvas: read('canvas'),
    float: read('float'),
    floatLine: read('line'),
    ink: read('ink'),
    dim: read('dim'),
    grid: read('line'),
    axis: read('line-strong'),
    chosen: read('row-selected'),
    accent: read('accent'),
    onData: read('on-series'),
    tones: {
      neutral: read('neutral'),
      info: read('info'),
      work: read('work'),
      success: read('success'),
      warning: read('warning'),
      attention: read('attention'),
      danger: read('danger'),
    },
    series: Array.from({ length: 8 }, (_, at) => read(`series-${String(at + 1)}`)),
    ramp: [],
  };
}

const hueFrom = (value: string): number => hueInHsl([...(rgbOf(value) ?? [0, 0, 0]), 1]).hue;

const solid = (value: string): Rgba => {
  const [red, green, blue] = rgbOf(value) ?? [0, 0, 0];
  return [red, green, blue, 1];
};

const numbersTo = (count: number): number[] => Array.from({ length: count }, (_, at) => at);

describe('the points of a line', () => {
  const theme = themeOf('paper', 'light');
  const place = { theme, color: '#123456', visible: 24, width: 400 };
  test('each value of a short line has one, with a ring in the color of the ground', () => {
    const data = numbersTo(24);
    const points = pointsOf(data, place);
    expect(points).toMatchObject({
      symbol: 'circle',
      data,
      itemStyle: { color: '#123456', borderColor: theme.canvas },
    });
  });

  test('a long line and a narrow chart have none', () => {
    expect(pointsOf(numbersTo(25), { ...place, visible: 25 })).toMatchObject({
      symbol: 'none',
      data: numbersTo(25),
    });
    expect(pointsOf(numbersTo(24), { ...place, width: 200 })).toMatchObject({ symbol: 'none' });
  });

  test('a value with a hole at both sides always has one', () => {
    const none = { visible: 100 };
    const alone = { symbol: 'circle' };
    expect(pointsOf([1, null, 2, null, 3, 4], { ...place, ...none })['data']).toEqual([
      { value: 1, ...alone },
      null,
      { value: 2, ...alone },
      null,
      3,
      4,
    ]);
    expect(
      pointsOf([['a', 1], ['b', null], { value: ['c', 2], name: 'x' }], { ...place, ...none })['data'],
    ).toEqual([{ value: ['a', 1], ...alone }, ['b', null], { value: ['c', 2], name: 'x', ...alone }]);
    // A line that goes over the holes has no value alone.
    expect(pointsOf([1, null, 2], { ...place, ...none, connected: true })['data']).toEqual([1, null, 2]);
  });

  test('the sign of an option stays, and its empty form is full', () => {
    expect(pointsOf(numbersTo(3), { ...place, visible: 3, sign: 'emptyDiamond' })).toMatchObject({
      symbol: 'diamond',
    });
    expect(pointsOf(numbersTo(3), { ...place, visible: 3, sign: 'none' })).toMatchObject({ symbol: 'none' });
  });
});

describe.each(looks)('the colors in %s %s', (look, scheme) => {
  const theme = themeOf(look, scheme);

  test('a series with a tone has its color, and no other one looks like it', () => {
    const values = [1];
    const none = { name: 'Runs', values };
    const failed = { name: 'Failed', values, tone: 'danger' } as const;
    const passed = { name: 'Passed', values, tone: 'success' } as const;
    const wrong: ChartSeries = JSON.parse('{"name":"a","values":[],"tone":"toString"}');
    const list = readLook(look);
    const data = Array.from({ length: 8 }, (_, at) =>
      hex(rgb(color(list, `data-${String(at + 1)}`, scheme))),
    );
    const own = { ...theme, series: data };
    const { danger, success } = theme.tones;
    // A series without a tone keeps the color of its place.
    expect(colorsOf([none, failed, none], own)).toEqual([data[0], danger, data[2]]);
    expect(colorsOf([failed], own)).toEqual([danger]);
    expect(colorsOf([none, none, wrong], own)).toEqual(data.slice(0, 3));
    // The second color of the data is green, so it is not there beside a success.
    const [first, second = '', third] = colorsOf([none, none, passed], own);
    expect([first, third]).toEqual([data[0], success]);
    expect(data.slice(3)).toContain(second);
    expect(Math.abs(hueFrom(second) - hueFrom(success))).toBeGreaterThan(20);
  });

  test.each([
    ['red', 'danger'],
    ['#f44336', 'danger'],
    ['#d32f2f', 'danger'],
    ['rgb(220, 53, 69)', 'danger'],
    ['#fd7e14', 'attention'],
    ['#ff5722', 'danger'],
    ['#ffc107', 'warning'],
    ['yellow', 'warning'],
    ['green', 'success'],
    ['#4caf50', 'success'],
    ['#91cc75', 'success'],
    ['#2196f3', 'info'],
    ['blue', 'info'],
    ['#999', 'neutral'],
    ['white', 'neutral'],
    ['black', 'neutral'],
  ] as const)('%s keeps its meaning: %s', (foreign, tone) => {
    expect(colorFor(foreign, theme)).toBe(theme.tones[tone]);
  });

  test('each foreign color becomes a color of the look, and never purple', () => {
    const own = new Set([...Object.values(theme.tones), ...theme.series]);
    for (let hue = 0; hue < 360; hue += 5)
      for (const strength of [20, 60, 100])
        for (const light of [15, 45, 75]) {
          const foreign = `hsl(${String(hue)}, ${String(strength)}%, ${String(light)}%)`;
          const result = colorFor(foreign, theme);
          expect(own.has(result), foreign).toBe(true);
          expect(colorFor(foreign.toUpperCase(), theme)).toBe(result);
          const [red, green, blue] = rgbOf(result) ?? [0, 0, 0];
          const seen = hueInHsl([red, green, blue, 1]);
          if (seen.strength > 0.15)
            expect(seen.hue > 250 && seen.hue < 330, `${foreign} ${result}`).toBe(false);
        }
  });

  test('a color that nobody knows also always gives the same color', () => {
    expect(theme.series).toContain(colorFor('oklch(0.7 0.1 200)', theme));
    expect(colorFor('no color', theme)).toBe(colorFor(' No Color ', theme));
  });

  test('a text on a color of the data is easy to read', () => {
    for (const fill of [...theme.series, ...Object.values(theme.tones)]) {
      expect(contrast(solid(fill), solid(onColor(fill, theme))), fill).toBeGreaterThan(4);
    }
  });
});

test('a name always has the same number', () => {
  expect(hash('Sales')).toBe(hash('Sales'));
  expect(new Set(['Sales', 'Costs', 'Runs', 'Faults'].map((name) => hash(name) % 8)).size).toBeGreaterThan(1);
});

test.each([
  [[4480], { min: 0, max: 5000, interval: 1000 }],
  [[3, 9, 97], { min: 0, max: 100, interval: 20 }],
  [[120, 260], { min: 0, max: 300, interval: 50 }],
  [[-120, 150], { min: -150, max: 150, interval: 50 }],
  [[-3, -9], { min: -10, max: 0, interval: 2 }],
  [[0.1, 0.3], { min: 0, max: 0.3, interval: 0.05 }],
  [[], { min: 0, max: 1, interval: 0.25 }],
  [[0, 0], { min: 0, max: 1, interval: 0.25 }],
  [[8e199], { min: 0, max: 8e199, interval: 2e199 }],
])('the scale for %j has round ends', (values, scale) => {
  expect(scaleFor(values)).toEqual(scale);
});

/** How much of a scale is empty. */
const emptyOf = (value: number, top: number): number => (top - value) / top;

describe('a scale', () => {
  const nice = [1, 2, 2.5, 5].flatMap((step) =>
    [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4].map((power) => step * 10 ** power),
  );
  const largest = [
    ...Array.from({ length: 10_000 }, (_, at) => at + 1),
    ...Array.from({ length: 999 }, (_, at) => (at + 1) / 1000),
  ];

  test.each([
    ['normal', partsIn(200), [4, 6]],
    ['low', partsIn(90), [2, 3]],
  ] as const)(
    'of a %s drawing has the parts with the least empty space, for each largest value',
    (_, room, [few, many]) => {
      expect(room).toEqual([few, many]);
      const faults: string[] = [];
      for (const value of largest) {
        const { min, max, interval } = scaleFor([value], room);
        const count = Math.round(max / interval);
        const best = Math.min(
          ...nice.flatMap((step) => {
            const parts = Math.max(few, Math.ceil(value / step - 1e-9));
            return parts <= many ? [emptyOf(value, parts * step)] : [];
          }),
        );
        const own = emptyOf(value, max);
        const isNice = nice.some((step) => Math.abs(step - interval) < step * 1e-9);
        if (min !== 0 || count < few || count > many || max < value || !isNice || own > best + 1e-6)
          faults.push(`${String(value)}: ${String(max)} in ${String(count)}`);
        if (own > 0.2 && best < 0.2) faults.push(`${String(value)}: ${String(own)}`);
        if (/\d{8}/.test(`${String(max)} ${String(interval)}`))
          faults.push(`${String(value)}: ${String(interval)}`);
      }
      expect(faults).toEqual([]);
    },
  );

  test('has zero as a line, and does not change at each new value', () => {
    for (let low = -200; low <= 0; low += 7)
      for (let high = 1; high <= 200; high += 9) {
        const { min, max, interval } = scaleFor([low, high]);
        expect(Math.abs((min / interval) % 1)).toBeLessThan(1e-9);
        expect([min <= low, max >= high]).toEqual([true, true]);
        const count = Math.round((max - min) / interval);
        expect(count >= 4 && count <= 6).toBe(true);
      }
    const tops = new Set(Array.from({ length: 1000 }, (_, at) => scaleFor([1000 + at * 9]).max));
    expect(tops.size).toBeLessThanOrEqual(12);
  });

  test('is one with the same lines for two axes, and has no part of a whole number', () => {
    const [runs, cost] = scalesFor([
      { min: 0, max: 4480 },
      { min: 0, max: 52 },
    ]);
    expect([runs, cost].map((one) => one && (one.max - one.min) / one.interval)).toEqual([6, 6]);
    expect(scalesFor([{ min: 0, max: 3, whole: 1 }])).toEqual([{ min: 0, max: 4, interval: 1 }]);
    expect(scalesFor([{ min: 0, max: 9, whole: 1 }])).toEqual([{ min: 0, max: 10, interval: 2 }]);
  });
});

const recolor = (foreign: string): string => `our ${foreign}`;

describe('a foreign option', () => {
  test('has no design, no code, no picture and no link', () => {
    const bad = {
      type: 'bar',
      name: '<img src=x onerror=alert(1)>',
      link: 'javascript:alert(1)',
      animation: true,
      symbol: 'image://https://example.com/a.png',
      itemStyle: { color: 'red', shadowBlur: 20, borderRadius: 8, decal: {}, borderColor: '#000' },
      label: {
        show: true,
        fontSize: 40,
        fontFamily: 'Papyrus',
        color: 'purple',
        backgroundColor: { image: 'https://example.com/a.png' },
        formatter: 'function (p) { return p.name; }',
        rich: { a: { fontSize: 80, backgroundColor: { image: 'x' } } },
      },
      tooltip: { formatter: '<b>{b}</b><br/>{c}', extraCssText: 'position:fixed', renderMode: 'html' },
      data: [1, Number.NaN, Infinity, { value: 4, itemStyle: { color: { image: 'x' } }, link: 'x' }, () => 1],
    };
    const { name: _, ...rest } = seriesIn(bad, recolor);
    expect(JSON.stringify(rest)).not.toMatch(
      /shadow|fontSize|Papyrus|purple|image|link|return|animation|decal|fixed|html|<b>/,
    );
    expect(seriesIn(bad, recolor)).toMatchObject({
      name: bad.name,
      symbol: 'circle',
      itemStyle: { color: 'our red' },
      label: { show: true, rich: { a: {} } },
      tooltip: { formatter: '{b}\n{c}' },
      data: [1, null, null, { value: 4 }, null],
    });
  });

  test('keeps what is empty: the part below the bars of a waterfall', () => {
    const series = seriesIn(
      { type: 'bar', itemStyle: { color: 'transparent', borderColor: 'transparent' } },
      recolor,
    );
    expect(series['itemStyle']).toMatchObject({ color: 'transparent' });
    expect(isHelper({ type: 'bar', itemStyle: { color: 'rgba(0,0,0,0)' } })).toBe(true);
    expect(isHelper({ type: 'bar', itemStyle: { opacity: 0 } })).toBe(true);
    expect(isHelper({ type: 'bar', itemStyle: { color: '#aabbcc' } })).toBe(false);
    expect(isHelper({ type: 'bar', itemStyle: { color: '#000000' } })).toBe(false);
  });

  test('cannot have itself in it, and cannot change an object', () => {
    const loop: Record<string, unknown> = { type: 'bar' };
    loop['more'] = loop;
    expect(() => seriesIn(loop, recolor)).toThrow('too many levels');
    expect(() => plain(loop)).toThrow('too many levels');
    const parsed: unknown = JSON.parse('{"__proto__":{"bad":1},"a":1}');
    expect(plain(parsed)).toEqual({ a: 1 });
    expect(Object.hasOwn(Object.prototype, 'bad')).toBe(false);
  });

  test('a template stays, and a function or HTML does not', () => {
    expect(template('{b}: {c} ms')).toBe('{b}: {c} ms');
    // Two characters, as in an option in JSON that was made a text two times
    expect(template('{b}\\n{c}')).toBe('{b}\n{c}');
    expect(template('(p) => p.name')).toBeUndefined();
    expect(template('function(p){}')).toBeUndefined();
    expect(template('a < b and b > c')).toBe('a < b and b > c');
    // Two halves must not make a new tag.
    expect(template('<scr<b>ipt>x</scr</b>ipt>')).toBe('x');
    expect(template('<'.repeat(3000))).toBeUndefined();
    expect(template({})).toBeUndefined();
  });

  test('a map of colors keeps its order', () => {
    const map = visualIn({ inRange: { color: ['red', { colorStops: [{ color: 'green' }] }, 5] } }, recolor);
    expect(map['inRange']).toEqual({ color: ['our red', 'our green'] });
  });
});

const read = (name: string) => readOption(free[name] ?? {}, words);

describe('what is in an option', () => {
  test.each([
    ['bar', ['Passed', 'Failed', 'Skipped']],
    ['pie', ['Search', 'Direct', 'Mail', 'Partners', 'Video']],
    ['radar', ['Version 1', 'Version 2']],
    ['graph', ['Outside', 'Service', 'Store']],
    ['themeRiver', ['Accounts', 'Payments', 'Delivery']],
    ['dataset', ['2024', '2025', '2026']],
    ['treemap', []],
  ])('the legend of %s', (name, legend) => {
    expect(read(name).legend).toEqual(legend);
  });

  test('the axes that a person can zoom', () => {
    const ids = (name: string): string[] => read(name).axes.map(({ id }) => id);
    expect(ids('bar')).toEqual(['x0']);
    expect(ids('barDown')).toEqual(['y0']);
    expect(ids('scatter')).toEqual(['x0', 'y0']);
    expect(ids('grids')).toEqual(['x0', 'x1']);
    expect(ids('themeRiver')).toEqual(['s0']);
    expect(ids('pie')).toEqual([]);
    expect(read('graph').free).toBe(true);
    const together = readOption(
      { ...free['grids'], dataZoom: { xAxisIndex: [0, 1], start: 20, end: 60 } },
      words,
    );
    expect(together.axes).toMatchObject([{ id: 'x0-1', indexes: [0, 1], start: [20, 60] }]);
    const place = readOption(
      { ...free['bar'], dataZoom: [{ startValue: 'February', endValue: 'June' }] },
      words,
    );
    expect(place.axes[0]?.start).toEqual([20, 100]);
  });

  test('the room for all labels of an axis, and the title', () => {
    expect(read('barDown').rows).toBe(16);
    expect(read('line')).toMatchObject({ title: 'Memory of two servers', subtitle: 'Average of each day' });
    const ring = readOption({ title: { text: '42', top: 'center', left: 'center' }, series: [] }, words);
    expect(ring.title).toBe('');
  });

  test('a legend can hide a series at the start', () => {
    const option = { ...free['bar'], legend: { selected: { Failed: false } } };
    expect(readOption(option, words).hidden).toEqual(['Failed']);
  });

  test.each([
    [{}],
    [{ series: null }],
    [{ series: 5, xAxis: 'x', yAxis: [], title: [] }],
    [{ series: [null, 1] }],
  ])('%j has no data and is no fault', (option) => {
    expect(readOption(option, words).points).toBe(0);
  });
});

const rowsOf = (option: object): unknown =>
  chartTable({ option: { ...option } })?.rows.map(({ cells }) => cells);

const shownBy = (option: object, format?: ChartFormat): unknown => {
  const table = chartTable({ option: { ...option } }, { numbers: 'en' }, format);
  return table?.rows.map((row) => table.columns.map(({ cell }) => cell(row)));
};

const headersOf = (option: ChartOption) => chartTable({ option })?.columns.map(({ header }) => header);

describe('chartTable', () => {
  const none = new Set(['lines']);
  test.each(Object.entries(free))('%s', (name, option) => {
    const table = chartTable({ option });
    if (none.has(name)) {
      expect(table).toBeNull();
      return;
    }
    expect(table?.rows.length).toBeGreaterThan(0);
    expect(table?.columns.length).toBeGreaterThan(1);
    const [row] = table?.rows ?? [];
    for (const column of table?.columns ?? []) {
      expect(column.header).not.toBe('');
      if (row) expect(column.cell(row)).not.toMatch(/undefined|NaN|\[object/);
    }
  });

  test('a simple chart has a row for each category', () => {
    const table = chartTable(simple.bar);
    expect(table?.columns.map(({ header }) => header)).toEqual(['Month', 'Runs', 'Faults']);
    expect(table?.rows[2]?.cells).toEqual(['March', 150, null]);
  });

  test('series with pairs come together by their category', () => {
    expect(
      rowsOf({
        xAxis: { type: 'category', data: ['a', 'b'] },
        series: [
          { type: 'line', name: 'One', data: [['b', 2]] },
          { type: 'bar', name: 'Two', data: [{ value: 5 }, 6] },
        ],
      }),
    ).toEqual([
      ['a', null, 5],
      ['b', 2, 6],
    ]);
  });

  test('a number has all of its digits, and a year or an id has no sign for thousands', () => {
    const source = [
      ['Year', 'User ID', 'Sum'],
      [2026, 104_512, 1_234_567.891],
      ['2027', '007', 0.000_123_456_7],
    ];
    expect(shownBy({ dataset: { source }, series: [{ type: 'bar' }] })).toEqual([
      ['2026', '104512', '1,234,567.891'],
      ['2027', '007', '0.0001234567'],
    ]);
    const points = {
      xAxis: { name: 'Year' },
      yAxis: { name: 'Sum' },
      series: { type: 'scatter', data: [[2026, 5000]] },
    };
    expect(shownBy(points)).toEqual([['2026', '5,000']]);
    expect(
      shownBy(points, (value, { header }) => (header === 'Sum' ? `${String(value)} EUR` : undefined)),
    ).toEqual([['2026', '5000 EUR']]);
    expect(['Year', 'id', 'userId', 'Order ID', 'Zip code'].every(isPlainName)).toBe(true);
    expect(['Yearly sum', 'Idle time', 'Width', 'Paid'].some(isPlainName)).toBe(false);
  });

  test('a small number never shows as 0', () => {
    const { full, short, whole } = numbersFor('en');
    expect([full(0.000_123_456_7), short(0.000_123_456_7), full(1e-9), full(0), full(0.25)]).toEqual([
      '0.0001235',
      '0.0001235',
      '1E-9',
      '0',
      '0.25',
    ]);
    expect([whole(2026), whole(2026.5), short(2026)]).toEqual(['2026', '2,026.5', '2,026']);
  });

  test('the values of a heat map and of a calendar have the name of the series', () => {
    const grid = { xAxis: { type: 'category', data: ['Mon'] }, yAxis: { type: 'category', data: ['AM'] } };
    const heat = { type: 'heatmap', data: [[0, 0, 5]] };
    expect(headersOf({ ...grid, series: { ...heat, name: 'Commits' } })).toEqual(['X', 'Y', 'Commits']);
    expect(headersOf({ ...grid, series: heat })).toEqual(['X', 'Y', 'Value']);
    expect(
      headersOf({
        calendar: { range: '2026' },
        series: { type: 'heatmap', name: 'Commits', coordinateSystem: 'calendar', data: [['2026-01-01', 5]] },
      }),
    ).toEqual(['Date', 'Commits']);
  });

  test('a value with others in it is a text, and never an empty cell', () => {
    const made = chartTable({
      option: {
        dataset: {
          source: [
            { day: 'Mon', range: [1, 5], more: { low: 1, high: { at: 2 } }, open: false },
            { day: 'Tue', range: [], more: null, open: true },
          ],
        },
        series: { type: 'bar' },
      },
    });
    expect(made?.rows.map(({ cells }) => cells)).toEqual([
      ['Mon', '1, 5', 'low: 1, high: at: 2', 'false'],
      ['Tue', null, null, 'true'],
    ]);
  });

  test('a flow, a tree and a radar', () => {
    expect(rowsOf({ series: { type: 'sankey', links: [{ source: 'a', target: 'b', value: 3 }] } })).toEqual([
      ['a', 'b', 3],
    ]);
    expect(
      rowsOf({ series: { type: 'treemap', data: [{ name: 'a', children: [{ name: 'b', value: 1 }] }] } }),
    ).toEqual([
      ['a', null],
      ['a / b', 1],
    ]);
    expect(chartTable({ option: free['radar'] ?? {} })?.rows[0]?.cells).toEqual(['Speed', 60, 85]);
  });

  test('several types together have no table', () => {
    const mixed = {
      series: [
        { type: 'pie', data: [1] },
        { type: 'gauge', data: [2] },
      ],
    };
    expect(chartTable({ option: mixed })).toBeNull();
    expect(chartTable({ option: {} })).toBeNull();
  });
});

describe('the zoom', () => {
  const axis = { id: 'x0', target: 'xAxisIndex', indexes: [0], name: 'x', start: [0, 100] } as const;
  const labels = Array.from({ length: 11 }, (_, at) => String(at));

  test('gets smaller around a place, and never smaller than two categories', () => {
    const store = new ViewStore();
    store.describe([{ ...axis, labels }], false);
    store.zoom(2, new Map([['x0', 0]]));
    expect(store.rangeOf('x0')).toEqual([0, 50]);
    store.zoom(1000);
    const [from, to] = store.rangeOf('x0');
    expect(to - from).toBeCloseTo(10);
    store.move('x0', 1000);
    expect(store.rangeOf('x0')[1]).toBeCloseTo(100);
    store.zoom(0.001);
    expect(store.current().ranges.size).toBe(0);
  });

  test('stays if the axis stays, and starts as the option says', () => {
    const store = new ViewStore();
    store.describe([{ ...axis, labels, start: [20, 60] }], false);
    expect(store.rangeOf('x0')).toEqual([20, 60]);
    store.setRange('x0', [30, 40]);
    store.describe([{ ...axis, labels, start: [20, 60] }], false);
    expect(store.rangeOf('x0')).toEqual([30, 40]);
    store.describe([], false);
    expect(store.current().ranges.size).toBe(0);
  });
});

function Both() {
  const view = useChartView();
  return (
    <>
      <Chart {...simple.bar} view={view} selected={1} onSelectedChange={() => undefined} />
      <ChartControls view={view} />
      <FreeChart option={free['barDown'] ?? {}} />
    </>
  );
}

test('the server HTML has the size and the name, and obeys a strict content policy', () => {
  const html = renderToString(
    <StrictMode>
      <Both />
    </StrictMode>,
  );
  expect(html).toContain('aria-label="Bar chart: Runs and faults, 6 points"');
  // 16 categories with 20 each, and 80 for the axis
  expect(html).toContain('height="400"');
  expect(html).not.toMatch(/\sstyle=|<(style|script)\b|\son[a-z]+=/);
});

test('a point at a place that does not exist changes nothing', () => {
  const table = chartTable({
    option: {
      xAxis: { type: 'category', data: ['a', 'b'] },
      yAxis: {},
      series: {
        type: 'bar',
        name: 'One',
        data: [
          [-1, 5],
          [0.5, 6],
          ['b', 7],
        ],
      },
    },
  });
  expect(table?.rows.map(({ cells }) => cells)).toEqual([
    ['a', null],
    ['b', 7],
  ]);
});
