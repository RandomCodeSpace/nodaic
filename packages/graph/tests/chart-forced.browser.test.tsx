import '../src/styles.css';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { cdp, page, server } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { setLook } from '../../ui/tests/setup.ts';
import { hueOf, linear, rgbOf } from '../src/color.ts';
import { Chart, FreeChart, type ChartData } from '../src/charts/index.ts';
import { free, simple } from './chart-samples.ts';
import { ready } from './parts.tsx';

vi.setConfig({ testTimeout: 30_000 });

const drawingIn = (chart: Element): Element | null | undefined => chart.shadowRoot?.querySelector('div svg');

const force = async (scheme: 'light' | 'dark' | null): Promise<void> => {
  await cdp().send('Emulation.setEmulatedMedia', {
    features: scheme
      ? [
          { name: 'forced-colors', value: 'active' },
          { name: 'prefers-color-scheme', value: scheme },
        ]
      : [],
  });
};

const light = (color: string): number => {
  const [red, green, blue] = rgbOf(color) ?? [0, 0, 0];
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
};

const contrast = (a: string, b: string): number => {
  const [low = 0, high = 0] = [light(a), light(b)].toSorted((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

/** The hues of a drawing, in steps. Grey has none. */
const huesOf = (chart: Element): Set<number> => {
  const found = new Set<number>();
  for (const one of drawingIn(chart)?.querySelectorAll('*') ?? [])
    for (const name of ['fill', 'stroke']) {
      // The browser says the color that a person sees.
      const rgb = rgbOf(getComputedStyle(one).getPropertyValue(name));
      if (rgb && hueOf(rgb).strength > 0.06) found.add(Math.round(hueOf(rgb).hue / 25));
    }
  return found;
};

// WHY: in forced colors, the system gave each line the color of its texts. Nobody could tell two series apart, and also not
// find one in the legend.
describe.runIf(server.browser === 'chromium')('in forced colors', () => {
  afterEach(() => force(null));

  test.each([
    { look: 'paper', system: 'light' },
    { look: 'paper', system: 'dark' },
    { look: 'transit', system: 'light' },
    { look: 'transit', system: 'dark' },
  ] as const)('each kind keeps the colors of its data: $look, a $system system', async ({ look, system }) => {
    // The look is light, also if the ground of the system is black.
    setLook(look, 'light');
    // A chart that is far from the window does not draw.
    await page.viewport(800, 13_000);
    const all = [
      ...Object.entries(simple).map(([name, chart]) => <Chart key={name} {...(chart as ChartData)} />),
      ...Object.entries(free).map(([name, option]) => <FreeChart key={`free ${name}`} option={option} />),
    ];
    const screen = await render(<div>{all}</div>);
    await ready(document.body);
    const count = [...document.querySelectorAll('.nd-chart-drawing')].map((chart) => huesOf(chart).size);
    await force(system);
    await expect.poll(() => matchMedia('(forced-colors: active)').matches).toBe(true);
    await new Promise((done) => setTimeout(done, 600));
    await ready(document.body);
    const charts = [...document.querySelectorAll('.nd-chart-drawing')];
    const lost = (): string[] =>
      charts.flatMap((chart, at) =>
        huesOf(chart).size + 1 < (count[at] ?? 0) || (huesOf(chart).size === 0 && (count[at] ?? 0) > 0)
          ? [String(all[at]?.key)]
          : [],
      );
    // On a slow computer, the last charts still draw in the new colors.
    await expect.poll(lost, { timeout: 10_000 }).toEqual([]);
    const ground = system === 'light' ? '#ffffff' : '#000000';
    for (const mark of document.querySelectorAll('.nd-chart-swatch')) {
      const color = getComputedStyle(mark).borderTopColor;
      expect(contrast(color, ground), color).toBeGreaterThanOrEqual(3);
    }
    // The first ones have no text on a colored part. There, a text has the color for its part.
    for (const chart of charts.slice(0, Object.keys(simple).length))
      for (const text of drawingIn(chart)?.querySelectorAll('text') ?? [])
        expect(contrast(getComputedStyle(text).fill, ground), text.textContent).toBeGreaterThanOrEqual(4.5);
    await screen.unmount();
  });

  test('two series have two colors, in the drawing and in the legend', async () => {
    await force('dark');
    await render(<Chart {...simple.lines} />);
    await ready(document.body);
    const marks = [...document.querySelectorAll('.nd-chart-swatch')].map(
      (one) => getComputedStyle(one).borderTopColor,
    );
    expect(new Set(marks).size).toBe(4);
    const lines = [
      ...(drawingIn(document.querySelector('.nd-chart-drawing') ?? document.body)?.querySelectorAll('path') ??
        []),
    ].map((one) => getComputedStyle(one).stroke);
    for (const mark of marks) expect(lines).toContain(mark);
  });
});
