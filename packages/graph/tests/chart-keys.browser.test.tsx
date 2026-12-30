import '../src/styles.css';
import { useState, type ReactElement } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { expectNoFaults, setLook } from '../../ui/tests/setup.ts';
import { Chart } from '../src/charts/index.ts';
import { simple } from './chart-samples.ts';
import { ready } from './parts.tsx';

vi.setConfig({ testTimeout: 30_000 });

const chartOf = (): HTMLElement => {
  const chart = document.querySelector<HTMLElement>('.nd-chart-drawing');
  if (!chart) throw new Error('No chart');
  return chart;
};
const drawingIn = (chart: Element): Element | null | undefined => chart.shadowRoot?.querySelector('div svg');
/** The box with the values has the name of the series, and it is nowhere else in the drawing. */
const boxOf = (): string[] => {
  // A color has a text of two spaces.
  const texts = [...(drawingIn(chartOf())?.querySelectorAll('text') ?? [])]
    .map(({ textContent }) => textContent)
    .filter((text) => text.trim() !== '');
  const at = texts.indexOf('Runs');
  return at < 0 ? [] : texts.slice(at - 1);
};
/** The mark of the chosen category: its ground and the line below it. */
const marked = (): number => chartOf().shadowRoot?.querySelector('svg')?.childElementCount ?? 0;

function Chosen({ kind = 'bar', start = 1 }: { kind?: 'bar' | 'line'; start?: number | null }): ReactElement {
  const [row, setRow] = useState(start);
  return (
    <>
      <button type="button">Before</button>
      <Chart {...simple.bar} kind={kind} selected={row} onSelectedChange={setRow} />
      <button type="button">After</button>
    </>
  );
}
const input = (): HTMLElement => {
  const found = document.querySelector<HTMLElement>('.nd-chart-row');
  if (!found) throw new Error('No input');
  return found;
};
/** The place of a month in the chart */
const hover = async (month: number): Promise<void> => {
  const { width, height } = chartOf().getBoundingClientRect();
  await userEvent.hover(chartOf(), {
    position: { x: 40 + ((width - 50) * (month + 0.5)) / 6, y: height / 2 },
  });
};
const away = (): Promise<void> => userEvent.hover(document.body, { position: { x: 5, y: 690 } });

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(800, 700);
  await away();
});

const start = async (ui: ReactElement): Promise<void> => {
  await render(ui);
  await ready(document.body);
  await expect.poll(() => document.querySelector('.nd-chart-row')).not.toBeNull();
  page.getByRole('button', { name: 'Before' }).element().focus();
  while (document.activeElement !== input()) await userEvent.tab();
};

describe('the keys', () => {
  // WHY: a person who uses the keys sees the drawing too. With only a ground, the numbers were only for a screen reader.
  test.each(['bar', 'line'] as const)(
    'show the values of the category that they choose: %s',
    async (kind) => {
      await start(<Chosen kind={kind} />);
      await expect.poll(boxOf).toEqual(['February', 'Runs', '180', 'Faults', '24']);
      await userEvent.keyboard('{ArrowRight}{ArrowRight}');
      await expect.poll(boxOf).toEqual(['April', 'Runs', '210', 'Faults', '30']);
      await userEvent.keyboard('{End}');
      await expect.poll(boxOf).toEqual(['June', 'Runs', '240', 'Faults', '8']);
      // Without the focus, only the mark of the chosen one stays.
      await userEvent.tab();
      await expect.poll(boxOf).toEqual([]);
      await expect.poll(marked).toBe(2);
      await expectNoFaults();
    },
  );

  test('choose the first category if there is none, and show its values', async () => {
    await start(<Chosen start={null} />);
    expect(boxOf()).toEqual([]);
    await userEvent.keyboard('{ArrowRight}');
    await expect.poll(boxOf).toEqual(['January', 'Runs', '120', 'Faults', '12']);
  });

  // WHY: with two marked places, nobody knows which one the numbers belong to. The last input wins.
  test('and the pointer never mark two places', async () => {
    await start(<Chosen />);
    await expect.poll(boxOf).toContain('February');
    await hover(4);
    await expect.poll(boxOf).toEqual(['May', 'Runs', '260', 'Faults', '21']);
    expect(marked()).toBe(0);
    // The mouse rests there, and the keys go on.
    await userEvent.keyboard('{ArrowRight}');
    await expect.poll(boxOf).toEqual(['March', 'Runs', '150', 'Faults', '–']);
    await new Promise((done) => setTimeout(done, 300));
    expect(boxOf()).toContain('March');
    await hover(0);
    await expect.poll(boxOf).toContain('January');
    expect(marked()).toBe(0);
    await away();
    await expect.poll(boxOf).toEqual([]);
    await expect.poll(marked).toBe(2);
  });

  test('take the values away with Escape', async () => {
    await start(<Chosen />);
    await expect.poll(boxOf).toContain('February');
    await userEvent.keyboard('{Escape}');
    await expect.poll(boxOf).toEqual([]);
    await expect.poll(marked).toBe(2);
    await userEvent.keyboard('{ArrowRight}');
    await expect.poll(boxOf).toContain('March');
  });

  // WHY: around the drawing alone, the ring went through the title of the axis above it.
  test('have a ring that crosses no text', async () => {
    await start(<Chosen />);
    const figure = document.querySelector('.nd-chart');
    if (!figure) throw new Error('No figure');
    const { outlineStyle, outlineOffset } = getComputedStyle(figure);
    expect([outlineStyle, outlineOffset]).toEqual(['solid', '4px']);
    expect(getComputedStyle(figure.querySelector('.nd-chart-area') ?? figure).outlineStyle).toBe('none');
    const ring = figure.getBoundingClientRect();
    for (const part of figure.querySelectorAll('.nd-chart-title, .nd-chart-unit, .nd-chart-name')) {
      const box = part.getBoundingClientRect();
      expect(box.left).toBeGreaterThanOrEqual(ring.left - 1);
      expect(box.right).toBeLessThanOrEqual(ring.right + 1);
      expect(box.top).toBeGreaterThanOrEqual(ring.top - 1);
      expect(box.bottom).toBeLessThanOrEqual(ring.bottom + 1);
    }
  });
});
