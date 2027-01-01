import '../src/styles.css';
import './tall.css';
import { StrictMode, useState } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { cutEdges } from '../../ui/tests/cut-edges.ts';
import { expectNoFaults, setLook } from '../../ui/tests/setup.ts';
import { hueOf, rgbOf } from '../src/color.ts';
import {
  Chart,
  ChartControls,
  FreeChart,
  useChartView,
  type ChartData,
  type ChartFault,
  type ChartOption,
} from '../src/charts/index.ts';
import { free, simple } from './chart-samples.ts';
import { ready } from './parts.tsx';

vi.setConfig({ testTimeout: 30_000 });
const slow = { timeout: 10_000 };

beforeEach(async () => {
  await page.viewport(1200, 900);
  setLook('paper', 'light');
});
afterEach(() => {
  document.documentElement.removeAttribute('lang');
});

const frames = async (count = 3): Promise<void> => {
  for (let at = 0; at < count; at++) await new Promise((done) => requestAnimationFrame(done));
};
/** The drawing of ECharts. It is the second element: the first one marks the chosen row. */
const drawingOf = (root: Element): SVGSVGElement => {
  const svg = root.querySelector('.nd-chart-drawing')?.shadowRoot?.querySelector('div svg');
  if (!(svg instanceof SVGSVGElement)) throw new Error('There is no drawing.');
  return svg;
};
const textsOf = (root: Element): string[] =>
  [...drawingOf(root).querySelectorAll('text')].map(({ textContent }) => textContent);
const areaOf = (root: Element): HTMLElement => {
  const area = root.querySelector<HTMLElement>('.nd-chart-area');
  if (!area) throw new Error('There is no area.');
  return area;
};
const sourceOf = (node: Node | null | undefined): string =>
  node ? [...node.childNodes].map((one) => new XMLSerializer().serializeToString(one)).join('') : '';

/** All colors that a drawing has, as attributes or as styles. */
function colorsOf(svg: SVGSVGElement): Set<string> {
  const found = new Set<string>();
  for (const element of svg.querySelectorAll('*'))
    for (const name of ['fill', 'stroke', 'stop-color']) {
      const value = element.getAttribute(name);
      // ECharts writes the word `source` for the edge of a band without a line. For a browser that is no color.
      if (value && !/^(?:none|transparent|source|url\(.*\))$/.test(value)) found.add(value.toLowerCase());
    }
  return found;
}
/** Colors that ECharts brings itself. None of them may be in a drawing. */
const foreign = new Set([
  '#5070dd',
  '#b6d634',
  '#505372',
  '#ff994d',
  '#0ca8df',
  '#ffd10a',
  '#fb628b',
  '#785db0',
  '#3fbe95',
  '#54555a',
  '#dbdee4',
  '#6d6e73',
  '#b7b9be',
  '#cfd2d7',
  '#e8ebf0',
  '#3c3c41',
  '#eb5454',
  '#47b262',
  'lightsteelblue',
]);

const pixel = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
function tokens(names: readonly string[]): number[] {
  return names.map((name) => {
    const probe = document.createElement('i');
    probe.style.color = `var(${name})`;
    document.body.append(probe);
    const { color } = getComputedStyle(probe);
    probe.remove();
    if (!pixel) throw new Error('No canvas');
    pixel.fillStyle = color;
    pixel.fillRect(0, 0, 1, 1);
    const [red = 0, green = 0, blue = 0] = pixel.getImageData(0, 0, 1, 1).data;
    return hueOf([red, green, blue]).hue;
  });
}
const own = [
  ...Array.from({ length: 8 }, (_, at) => `--nd-series-${String(at + 1)}`),
  ...['info', 'success', 'warning', 'attention', 'danger', 'accent', 'neutral'].map((tone) => `--nd-${tone}`),
];

describe.each([
  ['paper', 'light'],
  ['paper', 'dark'],
  ['transit', 'light'],
  ['transit', 'dark'],
] as const)('%s %s', (look, scheme) => {
  test('each type of series draws, with colors of the look only', async () => {
    setLook(look, scheme);
    const hues = tokens(own);
    const samples = Object.entries(free);
    const faults: string[] = [];
    const screen = await render(
      <>
        {samples.map(([name, option]) => (
          <div key={name} data-name={name}>
            <FreeChart
              option={option}
              onFault={({ message }) => {
                faults.push(`${name}: ${message}`);
              }}
            />
          </div>
        ))}
      </>,
    );
    for (const [name] of samples) {
      const place = screen.container.querySelector(`[data-name="${name}"]`);
      if (!place) throw new Error(name);
      place.scrollIntoView({ block: 'center' });
      await expect.poll(() => areaOf(place).dataset['state'], { ...slow, message: name }).toBe('ready');
      const svg = drawingOf(place);
      const shapes = svg.querySelectorAll('path, circle, rect').length;
      if (shapes < 4) faults.push(`${name}: only ${String(shapes)} shapes`);
      if (svg.querySelector('image, a, foreignObject, style, script, animate, filter'))
        faults.push(`${name}: an element that must not be there`);
      if (/NaN|undefined|Infinity/.test(sourceOf(svg))) faults.push(`${name}: a wrong number`);
      for (const color of colorsOf(svg)) {
        if (foreign.has(color)) faults.push(`${name}: ${color} of ECharts`);
        const rgb = rgbOf(color);
        if (!rgb) {
          faults.push(`${name}: ${color}`);
          continue;
        }
        const { hue, strength } = hueOf(rgb);
        const near = hues.some((one) => Math.abs(((one - hue + 540) % 360) - 180) < 16);
        if (strength > 0.05 && !near) faults.push(`${name}: ${color} has a foreign hue (${hue.toFixed()})`);
      }
    }
    expect(faults).toEqual([]);
  });

  test('has no accessibility fault, and the texts stay in the drawing', async () => {
    setLook(look, scheme);
    const screen = await render(
      <>
        <Chart {...simple.line} />
        <Chart {...simple.bar} selected={2} onSelectedChange={() => undefined} />
        <FreeChart option={free['bar'] ?? {}} />
        <FreeChart title="No type" option={{ series: [{ type: 'map', data: [1] }] }} />
        <FreeChart title="Nothing" option={{ series: [] }} />
      </>,
    );
    await ready(screen.container);
    expect(cutEdges()).toEqual([]);
    await expectNoFaults();
    for (const host of screen.container.querySelectorAll('.nd-chart-drawing')) {
      const frame = host.getBoundingClientRect();
      for (const text of host.shadowRoot?.querySelectorAll('text') ?? []) {
        const { left, right, top, bottom } = text.getBoundingClientRect();
        expect(
          [
            left >= frame.left - 1,
            right <= frame.right + 1,
            top >= frame.top - 1,
            bottom <= frame.bottom + 2,
          ],
          text.textContent,
        ).toEqual([true, true, true, true]);
      }
    }
  });
});

/** The width of the line of a simple chart, and that it has one faint area */
const lineWidth = async (look: string): Promise<number> => {
  setLook(look, 'light');
  const screen = await render(<Chart {...simple.line} />);
  await ready(screen.container);
  const areas = [...drawingOf(screen.container).querySelectorAll('path')].filter((path) =>
    path.getAttribute('fill')?.startsWith('url('),
  );
  expect(areas).toHaveLength(1);
  // It ends in nothing, and in the hue of the line: not in grey.
  const stops = [...drawingOf(screen.container).querySelectorAll('stop')].map((stop) => [
    rgbOf(stop.getAttribute('stop-color') ?? '')?.join(' '),
    stop.getAttribute('stop-opacity'),
  ]);
  expect(stops[1]?.[0]).toBe(stops[0]?.[0]);
  expect(stops[1]?.[1]).toBe('0');
  const widths = [...drawingOf(screen.container).querySelectorAll('path')].map((path) =>
    Number(path.getAttribute('stroke-width') ?? 0),
  );
  await screen.unmount();
  return Math.max(...widths);
};

test.each(['paper', 'transit'])('no text leaves its drawing at any width, in %s', async (look) => {
  setLook(look, 'light');
  const samples = { ...simple, ...free };
  const charts: readonly [string, ChartData][] = Object.entries(simple);
  const screen = await render(
    <>
      {charts.map(([name, chart]) => (
        <Chart key={name} {...chart} data-name={name} />
      ))}
      {Object.entries(free).map(([name, option]) => (
        <FreeChart key={name} option={option} data-name={name} />
      ))}
    </>,
  );
  const faults: string[] = [];
  for (const width of [1100, 700, 480, 330]) {
    // All charts are in the view, so all of them draw.
    await page.viewport(width, 16_000);
    for (const name of Object.keys(samples)) {
      const place = screen.container.querySelector(`[data-name="${name}"]`);
      if (!place) throw new Error(name);
      const wanted = String(Math.max(160, Math.floor(areaOf(place).clientWidth / 10) * 10));
      await expect
        .poll(() => areaOf(place).dataset['state'] === 'ready' && drawingOf(place).getAttribute('width'), {
          ...slow,
          message: `${name} ${wanted}`,
        })
        .toBe(wanted);
      const frame = drawingOf(place).getBoundingClientRect();
      for (const text of drawingOf(place).querySelectorAll('text')) {
        const { left, right, top, bottom } = text.getBoundingClientRect();
        const out = Math.max(frame.left - left, right - frame.right, frame.top - top, bottom - frame.bottom);
        if (out > 2) faults.push(`${name} ${wanted}: "${text.textContent}" ${out.toFixed()} px`);
      }
    }
  }
  expect(faults).toEqual([]);
});

/** The points of the lines: circles with an edge. */
const pointsIn = (chart: Element): Element[] => [
  ...drawingOf(chart).querySelectorAll('path[d^="M1 0A1 1"][stroke]'),
];
const shortLine = (count: number, holes: readonly number[] = []): ChartData => ({
  kind: 'line',
  title: `${String(count)} values`,
  xTitle: 'Day',
  yTitle: 'Runs',
  categories: Array.from({ length: count }, (_, at) => String(at)),
  series: [1, 2].map((seed) => ({
    name: `Line ${String(seed)}`,
    values: Array.from({ length: count }, (_, at) => (holes.includes(at) ? null : 50 * seed + (at % 7))),
  })),
});

describe('a simple chart', () => {
  test('draws a line of the look, with a faint area for one line alone', async () => {
    expect(await lineWidth('paper')).toBe(2);
    expect(await lineWidth('transit')).toBe(4);
  });

  test.each([
    ['paper', 'light', 5],
    ['paper', 'dark', 5],
    ['transit', 'light', 7],
    ['transit', 'dark', 7],
  ] as const)(
    'a line with few values has a small point at each one, in %s %s',
    async (look, scheme, size) => {
      setLook(look, scheme);
      const values = Array.from({ length: 9 }, (_, at) => at + 1);
      const screen = await render(
        <>
          <Chart {...shortLine(24)} />
          <Chart {...shortLine(25)} />
          <Chart {...shortLine(60, [9, 11])} />
          <FreeChart
            option={{ xAxis: { data: values }, yAxis: {}, series: [{ type: 'line', data: values }] }}
          />
        </>,
      );
      const charts = [...screen.container.querySelectorAll('.nd-chart')];
      for (const chart of charts) await expect.poll(() => areaOf(chart).dataset['state'], slow).toBe('ready');
      expect(charts.map((chart) => pointsIn(chart).length)).toEqual([48, 0, 2, 9]);
      const [first] = charts;
      const [point] = first ? pointsIn(first) : [];
      if (!first || !point) throw new Error('There is no point.');
      // The drawing makes a circle with a radius of 1 larger. Half of the edge covers the color.
      const radius = Number(/matrix\(([\d.]+)/.exec(point.getAttribute('transform') ?? '')?.[1]);
      expect(radius * 2 - radius * Number(point.getAttribute('stroke-width'))).toBeCloseTo(size);
      expect(point.getAttribute('stroke')).not.toBe(point.getAttribute('fill'));
    },
  );

  test('reports the row of a press, and marks the chosen one', async () => {
    const press = vi.fn<(row: number) => void>();
    function Own() {
      const [row, setRow] = useState<number | null>(null);
      return (
        <Chart
          {...simple.bar}
          selected={row}
          onSelectedChange={(next) => {
            press(next);
            setRow(next);
          }}
        />
      );
    }
    const screen = await render(<Own />);
    await ready(screen.container);
    const host = screen.container.querySelector('.nd-chart-drawing');
    const marks = (): number => host?.shadowRoot?.querySelector('svg')?.querySelectorAll('rect').length ?? 0;
    expect(marks()).toBe(0);
    const { width = 0 } = host?.getBoundingClientRect() ?? {};
    await userEvent.click(host ?? document.body, { position: { x: width * 0.3, y: 70 } });
    expect(press).toHaveBeenLastCalledWith(1);
    // While the values show, their ground is the one below the bar.
    await expect.poll(marks, slow).toBe(1);
    await userEvent.hover(document.body, { position: { x: 1, y: 890 } });
    await expect.poll(marks, slow).toBe(2);

    // The arrow keys do the same, and a screen reader says the numbers.
    const input = screen.getByRole('slider', { name: 'Chosen category' });
    await expect.element(input).toHaveAttribute('aria-valuetext', 'February: Runs 180, Faults 24');
    input.element().focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(press).toHaveBeenLastCalledWith(2);
    await expect.element(input).toHaveAttribute('aria-valuetext', 'March: Runs 150, Faults –');
  });

  test('has 500 rows, gaps, very large numbers and wrong values', async () => {
    const categories = Array.from({ length: 500 }, (_, at) => `Row ${String(at)}`);
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the test needs wrong values
    const wild = [1e308, -1e308, Number.NaN, Infinity, null, 'x', {}, undefined, 7, null] as number[];
    const screen = await render(
      <>
        <Chart
          kind="line"
          title="Many"
          xTitle="x"
          yTitle="y"
          categories={categories}
          series={[{ name: 'a', values: categories.map((_, at) => at % 90) }]}
        />
        <Chart
          kind="bar"
          title="Wild"
          xTitle="x"
          yTitle="y"
          categories={categories.slice(0, wild.length)}
          series={[{ name: 'a', values: wild }]}
        />
        <Chart
          kind="line"
          title="Nothing"
          xTitle="x"
          yTitle="y"
          categories={[]}
          series={[{ name: 'a', values: [] }]}
        />
      </>,
    );
    await ready(screen.container.children[0] ?? screen.container);
    const [many, other, nothing] = screen.container.querySelectorAll('.nd-chart');
    if (!many || !other || !nothing) throw new Error('A chart is missing.');
    await expect.poll(() => areaOf(other).dataset['state'], slow).toBe('ready');
    expect(sourceOf(drawingOf(many)) + sourceOf(drawingOf(other))).not.toMatch(/NaN|Infinity/);
    expect(textsOf(other)).toContain('8');
    expect(nothing.textContent).toContain('No data');
  });

  test('shows the numbers below the pointer as text', async () => {
    const screen = await render(
      <Chart
        {...simple.bar}
        series={[{ name: '<img src=x onerror=alert(1)>', values: [1234567, 2, 3, 4, 5, 6] }]}
      />,
    );
    await ready(screen.container);
    const host = screen.container.querySelector('.nd-chart-drawing');
    await userEvent.hover(host ?? document.body, { position: { x: 160, y: 80 } });
    await expect.poll(() => textsOf(screen.container).join('|'), slow).toContain('1,234,567');
    expect(textsOf(screen.container).join('|')).toContain('<img src=x onerror=alert(1)>');
    expect(host?.shadowRoot?.querySelector('img, image')).toBeNull();
    // All of the tooltip is in the font of the look.
    for (const text of drawingOf(screen.container).querySelectorAll('text'))
      if (text.textContent.trim()) expect(getComputedStyle(text).fontFamily).toContain('Figtree');
  });
});

test('a tooltip shows the unit of a template, and two characters for a new line make one', async () => {
  const screen = await render(
    <FreeChart
      option={{
        tooltip: { trigger: 'axis', valueFormatter: '{value} ms' },
        xAxis: { type: 'category', data: ['Load', 'Draw'] },
        yAxis: { type: 'value' },
        series: [
          { type: 'bar', name: 'Time', data: [1234, 20], label: { show: true, formatter: '{b}\\n{c}' } },
          { type: 'bar', name: 'Memory', data: [77, 80], tooltip: { valueFormatter: '{value} MB' } },
        ],
      }}
    />,
  );
  await ready(screen.container);
  const texts = (): string => textsOf(screen.container).join('|');
  // Each line is a text of its own.
  expect(texts()).toMatch(/(?:^|\|)Load\|1234/);
  const host = screen.container.querySelector('.nd-chart-drawing');
  await userEvent.hover(host ?? document.body, { position: { x: 160, y: 80 } });
  await expect.poll(texts, slow).toContain('1,234 ms');
  expect(texts()).toContain('77 MB');
});

describe('long names of categories', () => {
  const names = ['Requests from the public network', 'Requests from our own services', 'Everything else'];
  const option = {
    xAxis: { type: 'category', data: names },
    yAxis: { type: 'value' },
    series: { type: 'bar', data: [3, 2, 1] },
  };
  const long =
    'A name that is so long that it needs much more room than two lines have in this chart at any width';

  test.each([
    ['a free chart', () => <FreeChart option={option} />],
    [
      'a simple chart',
      () => <Chart {...simple.bar} categories={names} series={[{ name: 'Count', values: [3, 2, 1] }]} />,
    ],
  ])('few of them are in two lines, and not cut: %s', async (_, chart) => {
    const screen = await render(<div className="chart-box">{chart()}</div>);
    await ready(screen.container);
    const texts = textsOf(screen.container);
    expect(texts.join(' ')).not.toContain('…');
    for (const word of names.join(' ').split(' ')) expect(texts.join(' ')).toContain(word);
  });

  test('a cut name is complete in the tooltip', async () => {
    const screen = await render(
      <div className="chart-box">
        <FreeChart option={{ ...option, xAxis: { type: 'category', data: [long, 'b', 'c'] } }} />
      </div>,
    );
    await ready(screen.container);
    expect(textsOf(screen.container).join(' ')).toContain('…');
    const host = screen.container.querySelector('.nd-chart-drawing');
    await userEvent.hover(host ?? document.body, { position: { x: 90, y: 80 } });
    await expect
      .poll(() => textsOf(screen.container).join(' ').replaceAll(/\s+/g, ' '), slow)
      .toContain(long);
    // Also on a small screen, all of it is in the drawing.
    const { right } = drawingOf(screen.container).getBoundingClientRect();
    for (const text of drawingOf(screen.container).querySelectorAll('text'))
      expect(text.getBoundingClientRect().right).toBeLessThanOrEqual(right + 1);
  });
});

/** The numbers of a color of the look. */
const tokensOf = (names: readonly string[]): number[][] =>
  names.map((name) => {
    const probe = document.createElement('i');
    probe.style.color = `var(${name})`;
    document.body.append(probe);
    const { color } = getComputedStyle(probe);
    probe.remove();
    return [...(rgbOf(color) ?? [])];
  });

const focused = (): string => document.activeElement?.textContent ?? '';

test('the legend is one stop of the Tab key, and the arrow keys go through it', async () => {
  const option = {
    xAxis: { type: 'category', data: ['a', 'b'] },
    yAxis: { type: 'value' },
    series: ['One', 'Two', 'Three'].map((name) => ({ type: 'line', name, data: [1, 2] })),
  };
  const screen = await render(
    <>
      <button type="button">Before</button>
      <FreeChart option={option} />
      <button type="button">After</button>
    </>,
  );
  await ready(screen.container);
  const stops = screen.container.querySelectorAll('.nd-chart-legend button[tabindex="0"]');
  expect([...stops].map((stop) => stop.textContent)).toEqual(['One']);
  screen.getByRole('button', { name: 'One' }).element().focus();
  const seen: string[] = [];
  for (const key of ['ArrowRight', 'ArrowDown', 'ArrowRight', 'ArrowLeft', 'Home', 'End']) {
    await userEvent.keyboard(`{${key}}`);
    seen.push(focused());
  }
  expect(seen).toEqual(['Two', 'Three', 'Three', 'Two', 'One', 'Three']);
  // The last place stays the stop, and a press still hides the series.
  await userEvent.keyboard(' ');
  const third = screen.getByRole('button', { name: 'Three' });
  await expect.element(third).toHaveAttribute('aria-pressed', 'false');
  expect(third.element().tabIndex).toBe(0);
  screen.container.dir = 'rtl';
  await userEvent.keyboard('{ArrowRight}');
  expect(focused()).toBe('Two');
  await expectNoFaults();
});

/** A chart with its controls */
function Controlled({ option }: { option: ChartOption }) {
  const view = useChartView();
  return (
    <>
      <FreeChart option={option} view={view} />
      <ChartControls view={view} />
    </>
  );
}

const wheel = (host: Element, options: WheelEventInit): WheelEvent => {
  const { left, top, width, height } = host.getBoundingClientRect();
  const event = new WheelEvent('wheel', {
    bubbles: true,
    cancelable: true,
    composed: true,
    clientX: left + width / 2,
    clientY: top + height / 2,
    ...options,
  });
  host.dispatchEvent(event);
  return event;
};

describe('the zoom', () => {
  test('a plain wheel scrolls the page, and with Ctrl or Cmd it zooms', async () => {
    const screen = await render(<Controlled option={free['bar'] ?? {}} />);
    await ready(screen.container);
    const host = screen.container.querySelector('.nd-chart-drawing') ?? document.body;
    expect(wheel(host, { deltaY: -200 }).defaultPrevented).toBe(false);
    await frames();
    expect(textsOf(screen.container)).toContain('January');
    expect(wheel(host, { deltaY: -200, ctrlKey: true }).defaultPrevented).toBe(true);
    expect(wheel(host, { deltaY: -200, metaKey: true }).defaultPrevented).toBe(true);
    await expect.poll(() => textsOf(screen.container), slow).not.toContain('January');
    // Also at the end of the zoom, so that the page does not become larger.
    for (let at = 0; at < 20; at++) wheel(host, { deltaY: 200, ctrlKey: true });
    expect(wheel(host, { deltaY: 200, ctrlKey: true }).defaultPrevented).toBe(true);
    await expect.poll(() => textsOf(screen.container), slow).toContain('January');
  });

  test('the zoom and the legend stay after a change of the look and the scheme', async () => {
    const screen = await render(<Controlled option={free['bar'] ?? {}} />);
    await ready(screen.container);
    await screen.getByRole('button', { name: 'Zoom in' }).click();
    await screen.getByRole('button', { name: 'Zoom in' }).click();
    const failed = screen.getByRole('button', { name: 'Failed' });
    await expect.element(failed).toHaveAttribute('aria-pressed', 'true');
    await failed.click();
    await expect.poll(() => textsOf(screen.container), slow).not.toContain('January');
    await frames(5);
    const seen = (): string[] => textsOf(screen.container).filter((text) => /[a-z]/i.test(text));
    const before = seen();
    const slider = screen.getByRole('slider', { name: 'From' });
    const value = slider.element().getAttribute('aria-valuetext');
    expect(value).not.toBe('January');
    for (const [look, scheme] of [
      ['paper', 'dark'],
      ['transit', 'dark'],
    ] as const) {
      const old = [...colorsOf(drawingOf(screen.container))].join(' ');
      setLook(look, scheme);
      await expect
        .poll(() => {
          const svg = screen.container
            .querySelector('.nd-chart-drawing')
            ?.shadowRoot?.querySelector('div svg');
          return svg instanceof SVGSVGElement && [...colorsOf(svg)].join(' ') !== old;
        }, slow)
        .toBe(true);
      expect(seen()).toEqual(before);
      await expect.element(failed).toHaveAttribute('aria-pressed', 'false');
      await expect.element(slider).toHaveAttribute('aria-valuetext', value ?? '');
    }
  });

  test('the keys move each end of the range, and it says the label', async () => {
    const screen = await render(<Controlled option={free['bar'] ?? {}} />);
    await ready(screen.container);
    await expect.element(screen.getByRole('group', { name: 'Range of horizontal axis' })).toBeVisible();
    const from = screen.getByRole('slider', { name: 'From' });
    const to = screen.getByRole('slider', { name: 'To' });
    await expect.element(from).toHaveAttribute('aria-valuetext', 'January');
    from.element().focus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    await expect.element(from).toHaveAttribute('aria-valuetext', 'March');
    to.element().focus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(to).toHaveAttribute('aria-valuetext', 'May');
    await expect
      .poll(() => textsOf(screen.container).filter((text) => /[a-z]/i.test(text)), slow)
      .toEqual(['March', 'April', 'May']);
    await expectNoFaults();
    await screen.getByRole('button', { name: 'Show all' }).click();
    await expect.element(from).toHaveAttribute('aria-valuetext', 'January');
  });

  test('two axes of numbers have a range each, and a network becomes larger as a whole', async () => {
    const screen = await render(<Controlled option={free['scatter'] ?? {}} />);
    await ready(screen.container);
    await expect.element(screen.getByRole('group', { name: 'Range of Size (MB)' })).toBeVisible();
    await expect.element(screen.getByRole('group', { name: 'Range of Time (s)' })).toBeVisible();
    await screen.rerender(<Controlled option={free['graph'] ?? {}} />);
    await expect.poll(() => textsOf(screen.container), slow).toContain('Gateway');
    expect(screen.container.querySelector('input[type="range"]')).toBeNull();
    const size = (): number => {
      const [a, b] = ['Browser', 'Mail'].map((name) =>
        [...drawingOf(screen.container).querySelectorAll('text')]
          .find(({ textContent }) => textContent === name)
          ?.getBoundingClientRect(),
      );
      return Math.abs((a?.x ?? 0) - (b?.x ?? 0));
    };
    const before = size();
    await screen.getByRole('button', { name: 'Zoom in' }).click();
    await expect.poll(size, slow).toBeGreaterThan(before * 1.3);
    // The place of the nodes is the same after a change of the scheme.
    const large = size();
    setLook('paper', 'dark');
    await frames(20);
    await ready(screen.container);
    await expect.poll(() => Math.abs(size() - large), slow).toBeLessThan(2);
    await screen.getByRole('button', { name: 'Show all' }).click();
    await expect.poll(() => Math.abs(size() - before), slow).toBeLessThan(2);
  });

  test('a drag moves the visible part', async () => {
    const screen = await render(<Controlled option={free['bar'] ?? {}} />);
    await ready(screen.container);
    const from = screen.getByRole('slider', { name: 'From' });
    for (let at = 0; at < 3; at++) await screen.getByRole('button', { name: 'Zoom in' }).click();
    const before = Number(from.element().getAttribute('value') ?? 0);
    const host = screen.container.querySelector('.nd-chart-drawing') ?? document.body;
    const { left, top } = host.getBoundingClientRect();
    host.setPointerCapture = () => undefined;
    const at = (type: string, x: number): void => {
      host.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          pointerId: 1,
          isPrimary: true,
          button: 0,
          clientX: left + x,
          clientY: top + 80,
        }),
      );
    };
    at('pointerdown', 200);
    for (const x of [260, 400, 700]) {
      at('pointermove', x);
      await frames(2);
    }
    at('pointerup', 700);
    await expect.poll(() => Number(from.element().getAttribute('value') ?? 9), slow).toBeLessThan(before);
  });
});

const show = async (option: ChartOption): Promise<{ root: Element; faults: ChartFault[] }> => {
  const faults: ChartFault[] = [];
  const screen = await render(
    <FreeChart
      option={option}
      onFault={(fault) => {
        faults.push(fault);
      }}
    />,
  );
  await ready(screen.container);
  return { root: screen.container, faults };
};

describe('a hostile option', () => {
  test('brings no HTML, code, picture, link or foreign font', async () => {
    const { root, faults } = await show({
      title: { text: '<b>Title</b>', link: 'javascript:alert(1)', textStyle: { fontSize: 90 } },
      backgroundColor: { image: 'https://example.com/a.png' },
      graphic: [{ type: 'image', style: { image: 'https://example.com/a.png' } }],
      toolbox: { feature: { dataView: {}, saveAsImage: {} } },
      textStyle: { fontFamily: 'Papyrus' },
      tooltip: { renderMode: 'html', formatter: 'function (p) { return "<img src=x>"; }' },
      xAxis: {
        type: 'category',
        data: ['<script>alert(1)</script>', 'b'],
        axisLabel: { formatter: '(v) => v' },
      },
      yAxis: {},
      series: [
        {
          type: 'bar',
          name: '<img src=x>',
          symbol: 'image://https://example.com/a.png',
          itemStyle: { color: '#800080', shadowBlur: 30 },
          label: {
            show: true,
            formatter: '{a|{b}}',
            rich: { a: { backgroundColor: { image: 'https://example.com' } } },
          },
          data: [5, { value: 7, link: 'javascript:alert(1)' }],
        },
      ],
    });
    expect(faults).toEqual([]);
    const { shadowRoot } = root.querySelector('.nd-chart-drawing') ?? {};
    expect(shadowRoot?.querySelectorAll('image, img, a, script, filter, foreignObject')).toHaveLength(0);
    expect(sourceOf(shadowRoot)).not.toMatch(/Papyrus|example\.com|javascript/);
    expect(root.querySelector('.nd-chart-title')?.textContent).toBe('<b>Title</b>');
    expect(root.querySelector('b, img')).toBeNull();
  });

  test.each<[string, ChartOption, string]>([
    [
      'a type that does not exist',
      { series: [{ type: 'map', data: [1] }] },
      'The type of series "map" is not known.',
    ],
    ['no type', { series: [{ data: [1, 2] }] }, 'The type of series "" is not known.'],
  ])('%s gives a message', async (_, option, message) => {
    const { root, faults } = await show(option);
    expect(faults).toEqual([{ kind: 'option', message }]);
    expect(root.textContent).toContain(`The chart could not be drawn: ${message}`);
  });

  test('a circle in a flow, and an object that has itself in it, do not stop the page', async () => {
    const loop: Record<string, unknown> = { type: 'bar', data: [1] };
    loop['self'] = loop;
    const round = [
      { source: 'a', target: 'b', value: 1 },
      { source: 'b', target: 'a', value: 1 },
    ];
    for (const series of [loop, { type: 'sankey', data: [{ name: 'a' }, { name: 'b' }], links: round }]) {
      const { root, faults } = await show({
        xAxis: { type: 'category', data: ['a'] },
        yAxis: {},
        series: [series],
      });
      expect(faults).toHaveLength(1);
      expect(root.textContent).toContain('The chart could not be drawn:');
    }
  });

  test('a good option after a bad one draws', async () => {
    const screen = await render(<FreeChart option={{ series: [{ type: 'map', data: [1] }] }} />);
    await expect.poll(() => areaOf(screen.container).dataset['state'], slow).toBe('fault');
    await screen.rerender(<FreeChart option={free['bar'] ?? {}} />);
    await expect.poll(() => areaOf(screen.container).dataset['state'], slow).toBe('ready');
  });

  test('wrong types at each place draw something or give a message', async () => {
    const wrong = [null, 'x', -1, 1e300, Number.NaN, [], {}, true, [[]], [null]];
    type Way = readonly (string | number)[];
    /** All places in an option, as the ways to them. */
    const ways = (value: unknown, way: Way = []): Way[] => {
      if (typeof value !== 'object' || value === null) return [];
      return Object.entries(value).flatMap(([key, one]) => {
        const next = way.concat(key);
        return ways(one, next).concat([next]);
      });
    };
    const change = (value: unknown, [key, ...rest]: Way, to: unknown): unknown => {
      if (key === undefined) return to;
      if (Array.isArray(value))
        return value.map((one: unknown, at) => (String(at) === String(key) ? change(one, rest, to) : one));
      return Object.fromEntries(
        Object.entries(value ?? {}).map(([name, one]) => [name, name === key ? change(one, rest, to) : one]),
      );
    };
    const errors: string[] = [];
    const listen = (event: ErrorEvent): void => {
      errors.push(event.message);
    };
    addEventListener('error', listen);
    const screen = await render(<div />);
    let turn = 0;
    for (const [name, option] of Object.entries(free)) {
      const all = ways(option);
      // Some places of each option. The numbers go over all of them, and are the same in each run.
      for (let at = 0; at < 6; at++) {
        const way = all[(at * 37 + turn * 11) % Math.min(all.length, 60)] ?? [];
        turn += 1;
        const next = change(option, way, wrong[turn % wrong.length]);
        await screen.rerender(<FreeChart key={turn} option={typeof next === 'object' ? { ...next } : {}} />);
        await expect
          .poll(
            () =>
              screen.container.textContent.includes('No data') || areaOf(screen.container).dataset['state'],
            {
              ...slow,
              interval: 10,
              message: `${name} ${way.join('.')}`,
            },
          )
          .not.toBe('wait');
      }
    }
    removeEventListener('error', listen);
    expect(errors).toEqual([]);
  });
});

const pointerCalls = (calls: readonly (readonly unknown[])[]): number =>
  calls.filter(([type]) => /^(?:mouse|pointer|touch)/.test(String(type))).length;

/** The height of the lines behind the data, as a share of the height of the complete figure. */
const shareOf = (figure: Element): number => {
  // Firefox gives a flat line no rectangle, so the numbers come from the line itself.
  const lines = [...drawingOf(figure).querySelectorAll('path')].flatMap((path) => {
    const [, x1, y1, x2, y2] =
      /^M([\d.]+)[ ,]([\d.]+)L([\d.]+)[ ,]([\d.]+)$/.exec(path.getAttribute('d') ?? '')?.map(Number) ?? [];
    return y1 !== undefined && y1 === y2 && (x2 ?? 0) - (x1 ?? 0) > 100 ? [y1] : [];
  });
  return (Math.max(...lines) - Math.min(...lines)) / figure.getBoundingClientRect().height;
};

const placeOf = (root: Element, selector: string): DOMRect => {
  const found = root.querySelector(selector);
  if (!found) throw new Error(selector);
  return found.getBoundingClientRect();
};

describe('the form of a chart', () => {
  test.each([1200, 390])('at %i px, the drawing has two thirds of the height', async (width) => {
    await page.viewport(width, 3000);
    const screen = await render(
      <>
        <Chart {...simple.line} />
        <Chart {...simple.lines} />
        <Chart {...simple.bar} />
        <FreeChart option={free['line'] ?? {}} />
      </>,
    );
    await ready(screen.container);
    for (const figure of screen.container.querySelectorAll('.nd-chart'))
      expect(shareOf(figure), figure.textContent).toBeGreaterThan(0.645);
  });

  test('the name of the value axis is horizontal, above its numbers, and starts below the title', async () => {
    const screen = await render(
      <>
        <Chart {...simple.lines} />
        <FreeChart
          option={{
            title: { text: 'Two axes' },
            xAxis: { type: 'category', data: ['a', 'b'] },
            yAxis: [{ name: 'Euro' }, { name: 'Pieces' }],
            series: [
              { type: 'bar', name: 'One', data: [1, 2] },
              { type: 'line', name: 'Two', data: [30, 20], yAxisIndex: 1 },
            ],
          }}
        />
      </>,
    );
    await ready(screen.container);
    const [first, second] = screen.container.querySelectorAll('.nd-chart');
    if (!first || !second) throw new Error('A chart is missing.');
    expect([...second.querySelectorAll('.nd-chart-unit')].map(({ textContent }) => textContent)).toEqual([
      'Euro',
      'Pieces',
    ]);
    expect(textsOf(second)).not.toContain('Euro');
    const [title, unit] = [placeOf(first, '.nd-chart-title'), placeOf(first, '.nd-chart-unit')];
    expect(Math.abs(title.left - unit.left)).toBeLessThan(1);
    const numbers = [...drawingOf(first).querySelectorAll('text')]
      .filter((text) => /^[\d,]+$/.test(text.textContent))
      .map((text) => text.getBoundingClientRect());
    expect(unit.bottom).toBeLessThanOrEqual(Math.min(...numbers.map(({ top }) => top)) + 1);
    // The longest number starts where the title starts.
    expect(Math.min(...numbers.map(({ left }) => left)) - title.left).toBeLessThan(6);
  });

  test('the sign in the legend is the one of the drawing', async () => {
    const screen = await render(
      <>
        <Chart {...simple.bar} />
        <FreeChart option={free['line'] ?? {}} />
        <FreeChart option={free['scatter'] ?? {}} />
      </>,
    );
    await ready(screen.container);
    const marks = [...screen.container.querySelectorAll('.nd-chart')].map((figure) =>
      [...figure.querySelectorAll<HTMLElement>('.nd-chart-swatch')].map(({ dataset }) => dataset['mark']),
    );
    expect(marks).toEqual([
      [undefined, 'line'],
      ['line', 'dash'],
      ['dot', 'dot'],
    ]);
    const line = screen.container.querySelector('[data-mark="line"]');
    const { width, height } = line?.getBoundingClientRect() ?? { width: 0, height: 0 };
    expect(width).toBeGreaterThan(height * 3);
  });
});

test('a series with a tone has the color of this tone in the drawing and in the legend', async () => {
  const screen = await render(
    <Chart
      {...simple.bar}
      series={[
        { name: 'Runs', values: [30, 42, 35] },
        { name: 'Failed', values: [3, 4, 2], tone: 'danger' },
      ]}
    />,
  );
  await ready(screen.container);
  const probe = document.createElement('i');
  probe.style.color = 'var(--nd-danger)';
  document.body.append(probe);
  const danger = getComputedStyle(probe).color;
  probe.remove();
  const swatch = screen.container.querySelector('.nd-chart-swatch[data-mark="line"]');
  expect(swatch && getComputedStyle(swatch).borderTopColor).toBe(danger);
  const drawn = [...drawingOf(screen.container).querySelectorAll('path')].map(
    (path) => getComputedStyle(path).stroke,
  );
  expect(drawn).toContain(danger);
});

describe('a line in front of bars', () => {
  const bars = [30, 42, 35];
  const option = {
    xAxis: { type: 'category', data: ['Mon', 'Tue', 'Wed'] },
    yAxis: {},
    series: [
      { type: 'bar', name: 'Sales', data: bars },
      { type: 'line', name: 'Costs', lineStyle: { type: 'dashed' }, data: [20, 25, 30] },
    ],
  };

  test.each([
    [
      'a simple chart',
      () => (
        <Chart
          {...simple.bar}
          categories={['Mon', 'Tue', 'Wed']}
          series={[
            { name: 'Sales', values: bars },
            { name: 'Costs', values: [20, 25, 30] },
          ]}
        />
      ),
    ],
    ['a free chart', () => <FreeChart option={option} />],
  ])('has an edge in the color of the ground, and only one name: %s', async (_, chart) => {
    const screen = await render(chart());
    await ready(screen.container);
    const [canvas = [0, 0, 0]] = [tokensOf(['--nd-canvas'])[0]];
    const edges = (): Element[] =>
      [...drawingOf(screen.container).querySelectorAll('path')].filter(
        (path) =>
          path.getAttribute('stroke-width') === '6' &&
          rgbOf(path.getAttribute('stroke') ?? '')?.join() === canvas.join(),
      );
    expect(edges()).toHaveLength(1);
    // The edge of a dashed line has no gaps.
    expect(edges()[0]?.getAttribute('stroke-dasharray')).toBeNull();
    const host = screen.container.querySelector('.nd-chart-drawing');
    await userEvent.hover(host ?? document.body, { position: { x: 200, y: 80 } });
    await expect
      .poll(() => textsOf(screen.container).filter((text) => text === 'Costs').length, slow)
      .toBe(1);
    // Its edge goes away together with the line.
    await screen.getByRole('button', { name: 'Costs' }).click();
    await expect.poll(() => edges().length, slow).toBe(0);
  });
});

describe('the place of a chart', () => {
  test('has its height before the drawing is there, and follows the width in steps', async () => {
    const screen = await render(
      <div className="chart-box">
        <Chart {...simple.line} />
        <FreeChart option={free['barDown'] ?? {}} />
      </div>,
    );
    const [small, tall] = screen.container.querySelectorAll('.nd-chart-area');
    if (!small || !tall) throw new Error('A chart is missing.');
    expect([small, tall].map((area) => area.getBoundingClientRect().height)).toEqual([320, 400]);
    await ready(screen.container);
    expect([small, tall].map((area) => area.getBoundingClientRect().height)).toEqual([320, 400]);
    expect(drawingOf(screen.container).getAttribute('width')).toBe('450');
    const box = screen.container.firstElementChild;
    box?.classList.add('narrow');
    await expect.poll(() => drawingOf(screen.container).getAttribute('width'), slow).toBe('250');
    // All 16 names are there.
    expect(textsOf(tall).filter((text) => text.startsWith('Check')).length).toBe(15);
  });

  test('is higher in a narrow place, where its names need more lines', async () => {
    await page.viewport(390, 800);
    const screen = await render(
      <>
        <Chart {...simple.line} />
        <FreeChart option={free['pie'] ?? {}} />
      </>,
    );
    const heights = [...screen.container.querySelectorAll('.nd-chart-area')].map(
      (area) => area.getBoundingClientRect().height,
    );
    expect(heights).toEqual([320, 320]);
    await ready(screen.container);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
  });

  test('a chart far below draws only when it comes near, and gives its memory back', async () => {
    const screen = await render(
      <div>
        <Chart {...simple.line} />
        <div className="far" />
        <Chart {...simple.bar} />
      </div>,
    );
    const [first, last] = screen.container.querySelectorAll('.nd-chart');
    if (!first || !last) throw new Error('A chart is missing.');
    await expect.poll(() => areaOf(first).dataset['state'], slow).toBe('ready');
    await frames(10);
    expect(last.querySelector('.nd-chart-drawing')?.shadowRoot ?? null).toBeNull();
    last.scrollIntoView();
    await expect.poll(() => areaOf(last).dataset['state'], slow).toBe('ready');
    await expect
      .poll(() => first.querySelector('.nd-chart-drawing')?.shadowRoot?.childElementCount, slow)
      .toBe(0);
    first.scrollIntoView();
    await expect.poll(() => areaOf(first).dataset['state'], slow).toBe('ready');
  });

  test('50 mounts leave no element, no listener of the page and no drawing', async () => {
    const add = vi.spyOn(document, 'addEventListener');
    const remove = vi.spyOn(document, 'removeEventListener');
    // The strictest content policy blocks it, also for an empty text.
    const html = vi.spyOn(Element.prototype, 'innerHTML', 'set');
    const drawings: WeakRef<Element>[] = [];
    for (let at = 0; at < 50; at++) {
      const screen = await render(
        <StrictMode>
          <Chart {...simple.bar} />
        </StrictMode>,
      );
      // Some stop in the middle of the work.
      if (at % 5 === 0) {
        await ready(screen.container);
        drawings.push(new WeakRef(drawingOf(screen.container)));
      }
      await screen.unmount();
    }
    await frames(5);
    expect(document.querySelectorAll('[class^="nd-"], [_echarts_instance_], canvas')).toHaveLength(0);
    expect(pointerCalls(add.mock.calls)).toBe(pointerCalls(remove.mock.calls));
    expect(drawings.every((one) => !one.deref()?.isConnected)).toBe(true);
    expect(html).not.toHaveBeenCalled();
    html.mockRestore();
    add.mockRestore();
    remove.mockRestore();
  });
});

test('the words and the numbers are in the language of the application', async () => {
  const screen = await render(
    <Chart
      {...simple.bar}
      series={[{ name: 'Runs', values: [1234.5, 2, 3, 4, 5, 6] }]}
      words={{
        numbers: 'de',
        points: (count) => `${String(count)} Punkte`,
        name: (_, title, points) => `${title} (${points})`,
      }}
    />,
  );
  await ready(screen.container);
  await expect.element(screen.getByRole('img', { name: 'Runs and faults (6 Punkte)' })).toBeVisible();
  expect(textsOf(screen.container)).toContain('1.000');
});
