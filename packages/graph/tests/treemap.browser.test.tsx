import '../src/styles.css';
import './tall.css';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { setLook } from '../../ui/tests/setup.ts';
import { ChartControls, FreeChart, useChartView, type ChartOption } from '../src/charts/index.ts';
import { parts } from '../src/charts/json.ts';
import { free } from './chart-samples.ts';
import { ready } from './parts.tsx';

vi.setConfig({ testTimeout: 30_000 });
const slow = { timeout: 10_000 };

beforeEach(async () => {
  await page.viewport(1200, 900);
  setLook('paper', 'light');
});

const frames = async (count = 3): Promise<void> => {
  for (let at = 0; at < count; at++) await new Promise((done) => requestAnimationFrame(done));
};
function Controlled({ option }: { option: ChartOption }) {
  const view = useChartView();
  return (
    <>
      <FreeChart option={option} view={view} />
      <ChartControls view={view} />
    </>
  );
}
const wheel = (host: Element, deltaY: number, ctrlKey: boolean): WheelEvent => {
  const { left, top, width, height } = host.getBoundingClientRect();
  const place = { clientX: left + width / 2, clientY: top + height / 2 };
  const event = new WheelEvent('wheel', {
    bubbles: true,
    cancelable: true,
    composed: true,
    deltaY,
    ctrlKey,
    ...place,
  });
  host.dispatchEvent(event);
  return event;
};
/** The tooltip is a part of the drawing, so it would be in each comparison. */
const tooltip = { show: false };
const flat: ChartOption = {
  tooltip,
  series: [
    {
      type: 'treemap',
      data: Array.from({ length: 8 }, (_, at) => ({ name: `Part ${String(at)}`, value: 40 - at * 3 })),
    },
  ],
};
const deep: ChartOption = { ...free['treemap'], tooltip };
const hostOf = (root: Element): HTMLElement => {
  const host = root.querySelector<HTMLElement>('.nd-chart-drawing');
  if (!host) throw new Error('There is no drawing.');
  return host;
};
const drawingOf = (root: Element): SVGSVGElement => {
  const svg = hostOf(root).shadowRoot?.querySelector<SVGSVGElement>('div svg');
  if (!svg) throw new Error('There is no drawing.');
  return svg;
};
const textsOf = (root: Element): string[] =>
  [...drawingOf(root).querySelectorAll('text')].map(({ textContent }) => textContent);
/** The forms of the parts, and the names with their places. */
const formOf = (root: Element): string =>
  [...drawingOf(root).querySelectorAll('path, text')]
    .map((one) => `${one.textContent} ${one.getAttribute('d') ?? ''} ${one.getAttribute('transform') ?? ''}`)
    .join('\n');
/** Presses the part, or the entry of the row below, that has this name. */
const press = async (root: Element, name: string): Promise<void> => {
  const text = [...drawingOf(root).querySelectorAll('text')].find(({ textContent }) => textContent === name);
  if (!text) throw new Error(`There is no ${name}.`);
  const { x, y, width, height } = text.getBoundingClientRect();
  const { left, top } = hostOf(root).getBoundingClientRect();
  await userEvent.click(hostOf(root), { position: { x: x - left + width / 2, y: y - top + height / 2 } });
  await frames();
};
const drag = async (host: HTMLElement, dx: number, dy: number): Promise<void> => {
  const { left, top } = host.getBoundingClientRect();
  host.setPointerCapture = () => undefined;
  for (const [type, share] of [
    ['pointerdown', 0],
    ['pointermove', 0.2],
    ['pointermove', 0.6],
    ['pointermove', 1],
    ['pointerup', 1],
  ] as const) {
    const place = { clientX: left + 200 + dx * share, clientY: top + 120 + dy * share };
    host.dispatchEvent(
      new PointerEvent(type, { bubbles: true, pointerId: 1, isPrimary: true, button: 0, ...place }),
    );
    await frames(2);
  }
};

describe('a treemap', () => {
  test('becomes larger with the wheel and the buttons, moves with a drag, and goes back', async () => {
    const screen = await render(<Controlled option={flat} />);
    await ready(screen.container);
    const host = hostOf(screen.container);
    const before = formOf(screen.container);
    expect(wheel(host, -200, false).defaultPrevented).toBe(false);
    await drag(host, 40, 20);
    await frames();
    expect(formOf(screen.container)).toBe(before);

    expect(wheel(host, -200, true).defaultPrevented).toBe(true);
    await expect.poll(() => formOf(screen.container), slow).not.toBe(before);
    const large = formOf(screen.container);
    await drag(host, -60, -30);
    await expect.poll(() => formOf(screen.container), slow).not.toBe(large);
    const moved = formOf(screen.container);
    // The place stays after a change of the look.
    setLook('paper', 'dark');
    await frames(20);
    await ready(screen.container);
    await expect.poll(() => formOf(screen.container), slow).toBe(moved);

    await screen.getByRole('button', { name: 'Show all' }).click();
    await expect.poll(() => formOf(screen.container), slow).toBe(before);
    await screen.getByRole('button', { name: 'Zoom in' }).click();
    await expect.poll(() => formOf(screen.container), slow).not.toBe(before);
    await screen.getByRole('button', { name: 'Zoom out' }).click();
    await expect.poll(() => formOf(screen.container), slow).toBe(before);
  });

  test('its names stay complete and in the visible area', async () => {
    const screen = await render(<Controlled option={flat} />);
    await ready(screen.container);
    const host = hostOf(screen.container);
    for (const [x, y] of [
      [-30, -20],
      [90, 60],
      [-170, 10],
    ] as const) {
      wheel(host, -160, true);
      await drag(host, x, y);
      await frames(2);
      const frame = host.getBoundingClientRect();
      const names = [...drawingOf(screen.container).querySelectorAll('text')];
      expect(names.length).toBeGreaterThan(0);
      for (const name of names) {
        const { left, right, top, bottom } = name.getBoundingClientRect();
        expect(name.textContent).toMatch(/^Part \d$/);
        expect(
          Math.max(frame.left - left, right - frame.right, frame.top - top, bottom - frame.bottom),
        ).toBeLessThan(1);
      }
    }
  });

  test('a press on a part makes it large, and the row below goes back', async () => {
    const screen = await render(<Controlled option={deep} />);
    await ready(screen.container);
    const before = formOf(screen.container);
    const all = screen.getByRole('button', { name: 'Show all' });
    await expect.element(all).toBeDisabled();
    await press(screen.container, 'Jobs');
    expect(textsOf(screen.container).slice(-3)).toEqual(['Show all', 'Server', 'Jobs']);
    // The controls know it, so a drag and "Show all" work now.
    await expect.element(all).toBeEnabled();
    const large = formOf(screen.container);
    await drag(hostOf(screen.container), 30, 20);
    await expect.poll(() => formOf(screen.container), slow).not.toBe(large);
    await press(screen.container, 'Show all');
    await expect.element(all).toBeDisabled();
    await expect.poll(() => formOf(screen.container), slow).toBe(before);
  });

  test('a part that is almost as large as all of them stays at its place', async () => {
    const data = [
      {
        name: 'Large',
        value: 90,
        children: [
          { name: 'Most', value: 88 },
          { name: 'Rest', value: 2 },
        ],
      },
      { name: 'Small', value: 4 },
    ];
    const screen = await render(<Controlled option={{ tooltip, series: [{ type: 'treemap', data }] }} />);
    await ready(screen.container);
    const before = formOf(screen.container);
    await press(screen.container, 'Most');
    await expect.poll(() => formOf(screen.container), slow).toBe(before);
  });

  test.each(['treemap', 'graph'])('an own `roam: false` of a %s stays', async (type) => {
    const [one] = parts((type === 'graph' ? free['graph'] : flat)?.['series']);
    const screen = await render(<Controlled option={{ tooltip, series: [{ ...one, roam: false }] }} />);
    await ready(screen.container);
    const before = formOf(screen.container);
    await expect.element(screen.getByRole('button', { name: 'Zoom in' })).toBeDisabled();
    wheel(hostOf(screen.container), -200, true);
    await drag(hostOf(screen.container), 60, 20);
    await frames();
    expect(formOf(screen.container)).toBe(before);
  });
});
