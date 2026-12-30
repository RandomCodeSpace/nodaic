import '../src/styles.css';
import './tall.css';
import { useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cdp, page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Message } from '../../chat/src/index.ts';
import { finger } from '../../ui/tests/finger.ts';
import { setLook } from '../../ui/tests/setup.ts';
import { Chart, ChartControls, FreeChart, useChartView } from '../src/charts/index.ts';
import { free, simple } from './chart-samples.ts';
import { ready } from './parts.tsx';

vi.setConfig({ testTimeout: 30_000 });

const wait = (time: number): Promise<void> => new Promise((done) => setTimeout(done, time));
const chartOf = (at = 0): HTMLElement => {
  const chart = document.querySelectorAll<HTMLElement>('.nd-chart-drawing')[at];
  if (!chart) throw new Error('No chart');
  return chart;
};
const svgOf = (at = 0): SVGSVGElement => {
  const svg = chartOf(at).shadowRoot?.querySelector('div svg');
  if (!(svg instanceof SVGSVGElement)) throw new Error('No drawing');
  return svg;
};
/** The texts and all marks of the drawing. At rest, the box with the values and the band are not there. */
const textsOf = (at = 0): string =>
  [...svgOf(at).querySelectorAll('text')].map((one) => one.textContent).join('|');
const marksOf = (at = 0): string =>
  [...svgOf(at).querySelectorAll('path, text')]
    .map((one) => new XMLSerializer().serializeToString(one).replaceAll(/zr\d+-\w+/g, ''))
    .join('');

type Place = readonly [x: number, y: number];
/** A part of the width and of the height of a chart, as a place of the window. */
const placeIn = (at: number, x: number, y: number): Place => {
  const box = chartOf(at).getBoundingClientRect();
  return [box.left + box.width * x, box.top + box.height * y];
};
/** A real finger. The browser itself decides if it scrolls the page. */
async function touch(type: 'touchStart' | 'touchMove' | 'touchEnd', place?: Place): Promise<void> {
  const frame = window.frameElement?.getBoundingClientRect();
  const touchPoints = place ? [{ x: (frame?.left ?? 0) + place[0], y: (frame?.top ?? 0) + place[1] }] : [];
  await cdp().send('Input.dispatchTouchEvent', { type, touchPoints });
}
async function tap(place: Place): Promise<void> {
  await touch('touchStart', place);
  await touch('touchEnd');
}
/** Goes in steps, as a finger does. `look` runs after each step. */
async function go([x1, y1]: Place, [x2, y2]: Place, look?: () => void): Promise<void> {
  for (let step = 1; step <= 10; step++) {
    await touch('touchMove', [x1 + ((x2 - x1) * step) / 10, y1 + ((y2 - y1) * step) / 10]);
    await wait(16);
    look?.();
  }
}

/** Longer than the box needs to go away, and longer than a hold. */
const settled = 450;

/** What the chart shows at rest, to compare with. */
async function start(ui: ReactElement): Promise<{ rest: string; marks: string }> {
  await render(
    <div className="test-page">
      {ui}
      <div className="far" />
    </div>,
  );
  await ready(document.body);
  await wait(50);
  return { rest: textsOf(), marks: marksOf() };
}

function Zoomed(): ReactElement {
  const view = useChartView();
  return (
    <>
      <Chart {...simple.line} view={view} />
      <ChartControls view={view} />
    </>
  );
}

describe.runIf(server.browser === 'chromium')('a finger on a chart', () => {
  beforeEach(async () => {
    setLook('paper', 'light');
    await page.viewport(390, 700);
    await finger(true);
    scrollTo(0, 0);
  });
  afterEach(async () => {
    await touch('touchEnd').catch(() => undefined);
    await finger(false);
    scrollTo(0, 0);
  });

  // WHY: a finger covers the values while it is on the chart. So a person reads them after the release, and they must stay.
  test.each([
    ['line', <Chart key="" {...simple.line} />],
    ['lines', <Chart key="" {...simple.lines} />],
    ['bar', <Chart key="" {...simple.bar} />],
    ['free line', <FreeChart key="" option={free['line'] ?? {}} />],
    ['free bar', <FreeChart key="" option={free['bar'] ?? {}} />],
    ['pie', <FreeChart key="" option={free['pie'] ?? {}} />],
    ['heat map', <FreeChart key="" option={free['heatmap'] ?? {}} />],
    // It makes all other parts weaker. They must come back too.
    ['sankey', <FreeChart key="" option={free['sankey'] ?? {}} />],
  ])('the values stay after a tap and after a hold: %s', async (name, chart) => {
    const { rest, marks } = await start(chart);
    // The middle of this pie is a hole.
    const place = name === 'pie' ? placeIn(0, 0.85, 0.4) : placeIn(0, 0.5, 0.5);
    await tap(place);
    await wait(settled);
    const values = textsOf();
    expect(values.length).toBeGreaterThan(rest.length);
    await tap([20, chartOf().getBoundingClientRect().bottom + 60]);
    await expect.poll(() => marksOf()).toBe(marks);
    await touch('touchStart', place);
    await expect.poll(() => textsOf()).toBe(values);
    await wait(settled);
    await touch('touchEnd');
    await wait(settled);
    expect(textsOf()).toBe(values);
  });

  // WHY: a person compares two weeks with two taps. The box of the first one must not be in the way.
  test('a tap at a different place shows the values there', async () => {
    await start(<Chart {...simple.line} />);
    await tap(placeIn(0, 0.4, 0.5));
    await wait(settled);
    const first = textsOf();
    await tap(placeIn(0, 0.8, 0.5));
    await wait(settled);
    expect(textsOf()).not.toBe(first);
    expect(textsOf().split('|')).toHaveLength(first.split('|').length);
  });

  // WHY: with a slide, a person looks for the highest point. The values follow the finger, and the last ones stay.
  test('a slide to the side shows the values below the finger, and the last ones stay', async () => {
    const { rest } = await start(<Chart {...simple.line} />);
    const seen = new Set<string>();
    await touch('touchStart', placeIn(0, 0.3, 0.5));
    await go(placeIn(0, 0.3, 0.5), placeIn(0, 0.9, 0.52), () => seen.add(textsOf()));
    expect(seen.size).toBeGreaterThan(4);
    await touch('touchEnd');
    const last = textsOf();
    expect(last).not.toBe(rest);
    await wait(settled);
    expect(textsOf()).toBe(last);
    expect(scrollY).toBe(0);
  });

  // WHY: on a phone, a chart is as wide as the page, so most scrolls start on one. The box must not flash and must not stay.
  test.each([
    ['line', <Chart key="" {...simple.line} />],
    ['bar', <Chart key="" {...simple.bar} />],
    ['treemap', <FreeChart key="" option={free['treemap'] ?? {}} />],
  ])('a swipe up scrolls the page and shows no values, at no moment: %s', async (_, chart) => {
    const { marks } = await start(chart);
    const seen = new Set<string>();
    const [from, to] = [placeIn(0, 0.5, 0.8), placeIn(0, 0.52, 0.1)];
    await touch('touchStart', from);
    seen.add(marksOf());
    await go(from, to, () => seen.add(marksOf()));
    await touch('touchEnd');
    await wait(settled);
    seen.add(marksOf());
    expect(scrollY).toBeGreaterThan(80);
    expect(seen).toEqual(new Set([marks]));
  });

  // WHY: a person can hold first and then scroll. The browser says it with `pointercancel`, and the values must hear it.
  test('a hold and then a swipe takes the values away', async () => {
    const { marks } = await start(<Chart {...simple.line} />);
    const from = placeIn(0, 0.5, 0.8);
    await touch('touchStart', from);
    await expect.poll(() => marksOf()).not.toBe(marks);
    await go(from, placeIn(0, 0.5, 0.1));
    await touch('touchEnd');
    expect(scrollY).toBeGreaterThan(80);
    await expect.poll(() => marksOf()).toBe(marks);
  });

  // WHY: nothing on a phone says how to close the box, so each thing that a person tries must work.
  test('a tap outside, a scroll of the page and Escape take the values and the band away', async () => {
    const { marks } = await start(<Chart {...simple.bar} />);
    const show = async (): Promise<void> => {
      await tap(placeIn(0, 0.5, 0.5));
      await wait(settled);
      expect(marksOf()).not.toBe(marks);
    };
    await show();
    await tap([20, chartOf().getBoundingClientRect().bottom + 60]);
    await expect.poll(() => marksOf()).toBe(marks);
    await show();
    scrollBy(0, 40);
    await expect.poll(() => marksOf()).toBe(marks);
    await show();
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => marksOf()).toBe(marks);
  });

  // WHY: two boxes on a small screen cover a lot, and a person cannot know which one is new.
  test('a tap on a second chart takes the values of the first one away', async () => {
    const { marks } = await start(
      <>
        <Chart {...simple.line} />
        <Chart {...simple.bar} />
      </>,
    );
    const second = marksOf(1);
    await tap(placeIn(0, 0.5, 0.5));
    await wait(settled);
    expect(marksOf()).not.toBe(marks);
    chartOf(1).scrollIntoView({ block: 'end' });
    await tap(placeIn(1, 0.5, 0.5));
    await expect.poll(() => marksOf()).toBe(marks);
    await wait(settled);
    expect(marksOf(1)).not.toBe(second);
  });

  // WHY: most charts are in an answer. There, a list scrolls and not the page, and the browser says it in a different place.
  test('in a message, the values stay after a tap and go away with the scroll of the list', async () => {
    const { marks } = await start(
      <div className="finger-list" data-testid="list">
        <Message from="assistant">
          <Chart {...simple.line} />
        </Message>
        <div className="far" />
      </div>,
    );
    await tap(placeIn(0, 0.5, 0.5));
    await wait(settled);
    expect(marksOf()).not.toBe(marks);
    const from = placeIn(0, 0.5, 0.8);
    await touch('touchStart', from);
    await go(from, placeIn(0, 0.5, 0.2));
    await touch('touchEnd');
    expect(document.querySelector('[data-testid=list]')?.scrollTop).toBeGreaterThan(50);
    await expect.poll(() => marksOf()).toBe(marks);
  });

  // WHY: a list beside the chart can scroll by itself, for example a chat that grows. Then the chart did not move.
  test('a scroll that does not move the chart leaves the values', async () => {
    const { marks } = await start(
      <>
        <Chart {...simple.line} />
        <div className="finger-list" data-testid="list">
          <div className="far" />
        </div>
      </>,
    );
    await tap(placeIn(0, 0.5, 0.5));
    await wait(settled);
    document.querySelector('[data-testid=list]')?.scrollTo(0, 300);
    await wait(settled);
    expect(marksOf()).not.toBe(marks);
  });

  // WHY: a tap chooses a category, and the application draws the chart again. The values must be there after it too.
  test('a tap chooses a category one time, and its values stay', async () => {
    const choose = vi.fn<(row: number) => void>();
    function Chosen(): ReactElement {
      const [row, setRow] = useState<number | null>(null);
      return (
        <Chart
          {...simple.bar}
          selected={row}
          onSelectedChange={(next) => {
            choose(next);
            setRow(next);
          }}
        />
      );
    }
    const { rest } = await start(<Chosen />);
    await tap(placeIn(0, 0.5, 0.5));
    await wait(settled);
    expect(choose).toHaveBeenCalledOnce();
    expect(textsOf().length).toBeGreaterThan(rest.length);
  });

  // WHY: in a larger chart, the finger moves the chart. A box with values would cover what the person looks for.
  test('a slide in a larger chart moves it, and shows no values', async () => {
    await start(<Zoomed />);
    const button = document.querySelector<HTMLElement>('[aria-label="Zoom in"]');
    button?.click();
    button?.click();
    await wait(settled);
    const before = textsOf();
    await touch('touchStart', placeIn(0, 0.7, 0.5));
    await go(placeIn(0, 0.7, 0.5), placeIn(0, 0.3, 0.5));
    await touch('touchEnd');
    await wait(settled);
    expect(textsOf()).not.toBe(before);
    // The name of the series is only in the box with the values.
    expect(textsOf()).not.toContain('Response time');
  });

  // WHY: a treemap has its own movement: a tap makes a part larger. ECharts does not see the finger, so we must tell it.
  test('a tap on a part of a treemap makes it larger, as a click does', async () => {
    const { marks } = await start(<FreeChart option={{ ...free['treemap'], tooltip: { show: false } }} />);
    await tap(placeIn(0, 0.3, 0.4));
    await expect.poll(() => marksOf()).not.toBe(marks);
  });
});

// WHY: a computer with a touch screen has both. After a finger, the mouse must work as before.
test.runIf(server.browser === 'chromium')(
  'after a finger, the mouse shows its values and takes them away',
  async () => {
    setLook('paper', 'light');
    await page.viewport(800, 700);
    await finger(true);
    await start(<Chart {...simple.line} />);
    await tap(placeIn(0, 0.5, 0.5));
    await wait(settled);
    const touched = textsOf();
    expect(touched).toContain('Response time');
    await finger(false);
    const box = chartOf().getBoundingClientRect();
    await userEvent.hover(chartOf(), { position: { x: box.width * 0.8, y: box.height / 2 } });
    await expect.poll(() => textsOf()).not.toBe(touched);
    expect(textsOf()).toContain('Response time');
    await userEvent.hover(document.body, { position: { x: 5, y: 690 } });
    await expect.poll(() => textsOf()).not.toContain('Response time');
  },
);

/** An event of a finger, for a browser that has no real one here. */
const send = (type: string, [clientX, clientY]: Place, buttons = 1): void => {
  const own = {
    bubbles: true,
    composed: true,
    clientX,
    clientY,
    pointerType: 'touch',
    pointerId: 7,
    isPrimary: true,
    buttons,
  };
  svgOf().dispatchEvent(type === 'click' ? new MouseEvent(type, own) : new PointerEvent(type, own));
};

// WHY: only Chromium can act as a phone here. The order of the events is the same in each browser, and `pointercancel` too.
test('in each browser, the events of a finger show the values, and a scroll takes them away', async () => {
  setLook('paper', 'light');
  await page.viewport(390, 700);
  await start(<Chart {...simple.line} />);
  const place = placeIn(0, 0.5, 0.5);
  for (const type of ['pointerover', 'pointerdown', 'pointerup', 'pointerout', 'click']) send(type, place);
  await wait(settled);
  expect(textsOf()).toContain('Response time');
  send('pointerdown', place);
  send('pointercancel', place, 0);
  await expect.poll(() => textsOf()).not.toContain('Response time');
  // A scroll that starts on the chart shows nothing.
  send('pointerdown', place);
  expect(textsOf()).not.toContain('Response time');
  send('pointercancel', place, 0);
  await wait(settled);
  expect(textsOf()).not.toContain('Response time');
});
