import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { page } from 'vitest/browser';
import {
  DiffMeter,
  ForecastMeter,
  GroupMeter,
  Meter,
  MeterColor,
  MeterKey,
  SegmentMeter,
  ShareMeter,
  type MeterState,
} from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';

const states = [
  { value: 'passed', label: 'passed', tone: 'success' },
  { value: 'running', label: 'running' },
  { value: 'failed', label: 'failed', tone: 'danger' },
] as const;

type State = (typeof states)[number]['value'];

/** A list with this many items of each state, mixed. */
function items(passed: number, running: number, failed: number): State[] {
  const left: Record<State, number> = { passed, running, failed };
  const list: State[] = [];
  while (list.length < passed + running + failed)
    for (const state of ['failed', 'passed', 'running'] as const)
      if (left[state] > 0) {
        list.push(state);
        left[state] -= 1;
      }
  return list;
}

const room = (element: HTMLElement | null): void => {
  if (element) element.style.inlineSize = '400px';
};

function parts(name: RegExp): Element[] {
  return [...page.getByRole('img', { name }).element().querySelectorAll('.nd-meter-part')];
}

function boxes(name: RegExp): DOMRect[] {
  return parts(name).map((part) => part.getBoundingClientRect());
}

const widths = (name: RegExp): number[] => boxes(name).map((box) => Math.round(box.width));
const tonesOf = (name: RegExp): (string | null)[] =>
  parts(name).map((part) => part.getAttribute('data-tone'));

/** The space between each two parts from left to right. */
function gaps(name: RegExp): number[] {
  const sorted = boxes(name)
    .filter((box) => box.width > 0)
    .toSorted((first, second) => first.left - second.left);
  return sorted.slice(1).map((box, at) => Math.round((box.left - (sorted[at]?.right ?? 0)) * 10) / 10);
}

afterEach(() => {
  document.documentElement.removeAttribute('dir');
  vi.restoreAllMocks();
});

test('each meter has a name with all its values', async () => {
  setLook('paper', 'light');
  await render(
    <main ref={room}>
      <SegmentMeter label="Steps" states={states} items={items(2, 1, 1)} />
      <GroupMeter label="Checks" states={states} items={items(20, 0, 2)} />
      <ShareMeter
        label="Storage"
        parts={[
          { label: 'photos', value: 40, valueText: '40 GB' },
          { label: 'video', value: 20 },
        ]}
      />
      <ForecastMeter label="Budget" used={40} forecast={120} expected={50} />
      <ForecastMeter label="Minutes" used={4} forecast={8} max={10} />
      <DiffMeter label="report.ts" added={12} removed={3} />
    </main>,
  );
  for (const name of [
    'Steps: 2 passed, 1 running, 1 failed',
    'Checks: 20 passed, 2 failed',
    'Storage: photos 40 GB, video 20',
    'Budget: 40 of 100 used, forecast 120, expected by now 50',
    'Minutes: 4 of 10 used, forecast 8',
    'report.ts: 12 added, 3 removed',
  ])
    await expect.element(page.getByRole('img', { name, exact: true })).toBeInTheDocument();
  await expectNoFaults();
});

test('a text of the application replaces the words, and a decoration has no name', async () => {
  await render(
    <main>
      <DiffMeter label="report.ts" valueText="12 neu, 3 entfernt" added={12} removed={3} />
      <DiffMeter decorative added={1} removed={1} />
    </main>,
  );
  await expect.element(page.getByRole('img', { name: 'report.ts: 12 neu, 3 entfernt' })).toBeInTheDocument();
  expect(page.getByRole('img').elements()).toHaveLength(1);
  expect(document.querySelectorAll('.nd-diff-meter[aria-hidden="true"]')).toHaveLength(1);
});

/** The start and the end of each part, for each state. */
const spans = (name: RegExp): Record<string, number[][]> =>
  Object.fromEntries(
    parts(name).map((part) => [
      part.getAttribute('data-tone') ?? (part.hasAttribute('data-free') ? 'free' : 'data'),
      [...(part.getAttribute('d') ?? '').matchAll(/M(\d+) 0H(\d+)/g)].map(([, from, to]) => [
        Number(from),
        Number(to),
      ]),
    ]),
  );
const widthOf = (name: RegExp): number =>
  page.getByRole('img', { name }).element().getBoundingClientRect().width;

describe('segments', () => {
  test('each item has a part of 12 by 4 in its place, and each state is one path', async () => {
    await render(
      <SegmentMeter label="Steps" states={states} items={['passed', 'failed', 'passed', 'running']} />,
    );
    expect(spans(/Steps/)).toEqual({
      success: [
        [0, 12],
        [28, 40],
      ],
      danger: [[14, 26]],
      data: [[42, 54]],
    });
    expect([widthOf(/Steps/), boxes(/Steps/)[0]?.height]).toEqual([54, 4]);
  });

  test('with `sorted`, it says how far a list of steps is', async () => {
    const some: MeterState<'done' | 'runs' | 'open'>[] = [
      { value: 'done', label: 'done', tone: 'success' },
      { value: 'runs', label: 'running', tone: 'work' },
      { value: 'open', label: 'open', free: true },
    ];
    await render(
      <SegmentMeter
        label="Steps"
        size="s"
        sorted
        states={some}
        items={['done', 'runs', 'open', 'open', 'done', 'runs', 'done', 'open']}
      />,
    );
    const { success, work, free } = spans(/Steps: 3 done, 2 running, 3 open/);
    expect(success).toEqual([
      [0, 5],
      [7, 12],
      [14, 19],
    ]);
    expect(work?.map(([from]) => from)).toEqual([21, 28]);
    expect(free?.map(([from]) => from)).toEqual([35, 42, 49]);
    expect(widthOf(/Steps/)).toBe(54);
  });

  test('with too many items, each state is one part, and a single item stays visible', async () => {
    await render(<SegmentMeter label="Steps" states={states} items={items(2000, 0, 1)} />);
    expect(spans(/Steps/)).toEqual({ success: [[0, 98]], danger: [[100, 102]] });
  });

  test('without an item, it has no width', async () => {
    await render(<SegmentMeter label="Steps" states={states} items={[]} />);
    expect(widthOf(/Steps/)).toBe(0);
  });

  test('a state that does not exist is neutral', async () => {
    // @ts-expect-error -- JavaScript can give it
    await render(<SegmentMeter label="Steps" states={states} items={['passed', 'gone']} />);
    expect(tonesOf(/Steps/)).toEqual(['success', 'neutral']);
  });
});

describe('group', () => {
  test('up to 16 items are equal parts in the order of the states', async () => {
    await render(
      <div ref={room}>
        <GroupMeter label="Checks" states={states} items={items(8, 4, 4)} />
      </div>,
    );
    const all = boxes(/Checks/);
    expect(all).toHaveLength(16);
    const [first] = all;
    expect(all.every((box) => Math.abs(box.width - (first?.width ?? 0)) < 0.1 && box.height === 4)).toBe(
      true,
    );
    expect(gaps(/Checks/).every((gap) => Math.abs(gap - 3) < 0.2)).toBe(true);
    expect((all.at(-1)?.right ?? 0) - (first?.left ?? 0)).toBeCloseTo(400, 0);
    expect(tonesOf(/Checks/).join(' ')).toMatch(/^(success ){8}( ){4}danger/);
  });

  test('with more items, each state is as wide as its number', async () => {
    await render(
      <div ref={room}>
        <GroupMeter label="Checks" states={states} items={items(30, 0, 10)} />
      </div>,
    );
    const all = widths(/Checks/);
    expect(all).toHaveLength(2);
    expect((all[0] ?? 0) + (all[1] ?? 0)).toBe(397);
    expect((all[0] ?? 0) / (all[1] ?? 1)).toBeCloseTo(3, 1);
  });
});

test('shares are as wide as their part of the sum, in data colors or shades of one tone', async () => {
  setLook('paper', 'light');
  const share = [
    { label: 'a', value: 50 },
    { label: 'b', value: 30 },
    { label: 'c', value: 20 },
  ] as const;
  await render(
    <div ref={room}>
      <ShareMeter label="Colors" parts={share} />
      <ShareMeter label="Shades" tone="info" parts={share} />
    </div>,
  );
  const all = widths(/Colors/);
  expect(all).toEqual([199, 119, 80]);
  expect(boxes(/Colors/).every((box) => box.height === 8)).toBe(true);
  for (const name of [/Colors/, /Shades/])
    expect(new Set(parts(name).map((part) => getComputedStyle(part).backgroundColor)).size).toBe(3);
});

/** How light a color is, from 0 to 1 */
const lightOf = (color: string): number => {
  const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!pen) return 0;
  pen.fillStyle = color;
  pen.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0, blue = 0] = pen.getImageData(0, 0, 1, 1).data;
  return (red + green + blue) / 765;
};
const shaded = [
  { label: 'a', value: 6, shade: 5 },
  { label: 'b', value: 3, shade: 4 },
  { label: 'c', value: 14, shade: 3 },
  { label: 'd', value: 9, shade: 2 },
  { label: 'e', value: 50, shade: 1 },
  { label: 'free', value: 118, free: true },
] as const;

test.each([
  ['paper', 'light', 1],
  ['paper', 'dark', -1],
  ['transit', 'light', 1],
  ['transit', 'dark', -1],
] as const)(
  'each part can have its own shade, and all are easy to tell apart: %s, %s',
  async (look, scheme, way) => {
    setLook(look, scheme);
    await render(
      <div ref={room}>
        <ShareMeter label="Shades" tone="neutral" parts={shaded} limit={134} limitTone="attention" />
        <MeterKey tone="neutral" parts={shaded} />
        <MeterColor shade={1} />
      </div>,
    );
    const colors = parts(/Shades/).map((part) => getComputedStyle(part).backgroundColor);
    const lights = colors.slice(0, 5).map(lightOf);
    for (const [at, light] of lights.entries())
      if (at > 0) expect(((lights[at - 1] ?? 0) - light) * way, String(at)).toBeGreaterThan(0.06);
    // The words for the colors, and a mark alone, have the same ones.
    const marks = [...document.querySelectorAll('.nd-meter-color')].map(
      (one) => getComputedStyle(one).backgroundColor,
    );
    expect(marks).toEqual([...colors, colors[4]]);
    const pin = document.querySelector('.nd-meter-pin');
    const probe = document.querySelector<HTMLElement>('.nd-meter-head');
    if (!pin || !probe) throw new Error('No mark');
    probe.style.setProperty('background', 'var(--nd-attention-point)', 'important');
    expect(getComputedStyle(pin).backgroundColor).toBe(getComputedStyle(probe).backgroundColor);
  },
);

describe('forecast', () => {
  test('used lies on the forecast, a higher mark shows the expected, and more than all is cut', async () => {
    await render(
      <div ref={room}>
        <ForecastMeter label="Budget" used={40} forecast={120} expected={50} />
      </div>,
    );
    const meter = page.getByRole('img', { name: /Budget/ }).element();
    const bar = meter.getBoundingClientRect();
    const [forecast, used] = boxes(/Budget/);
    const pin = meter.querySelector('.nd-meter-pin')?.getBoundingClientRect();
    expect(bar.height).toBe(8);
    expect([forecast?.width, used?.width]).toEqual([400, 160]);
    expect([forecast?.left, used?.left]).toEqual([bar.left, bar.left]);
    expect(pin?.left).toBe(bar.left + 200);
    expect(pin?.height).toBeGreaterThan(bar.height);
  });

  test('a mark at the end stays inside', async () => {
    await render(
      <div ref={room}>
        <ForecastMeter label="Budget" used={100} forecast={100} expected={100} />
      </div>,
    );
    const meter = page.getByRole('img', { name: /Budget/ }).element();
    const pin = meter.querySelector('.nd-meter-pin')?.getBoundingClientRect();
    expect(pin?.right).toBe(meter.getBoundingClientRect().right);
  });
});

test('added and removed are 40 by 6, and a small part is at least 3 px', async () => {
  await render(
    <>
      <DiffMeter label="high" added={999} removed={1} />
      <DiffMeter label="two" added={3} removed={1} />
      <DiffMeter label="three" added={5} removed={0} />
      <DiffMeter label="none" added={0} removed={0} />
    </>,
  );
  const meter = page.getByRole('img', { name: /high/ }).element().getBoundingClientRect();
  expect([meter.width, meter.height]).toEqual([40, 6]);
  expect(widths(/high/)).toEqual([36, 3]);
  expect(widths(/two/)).toEqual([29, 10]);
  expect(widths(/three/)).toEqual([40, 0]);
  expect(widths(/none/)).toEqual([0, 0]);
  expect(page.getByRole('img', { name: /none/ }).element().getBoundingClientRect().width).toBe(40);
});

test('from right to left, each meter starts at the right', async () => {
  document.documentElement.dir = 'rtl';
  await render(
    <div ref={room}>
      <SegmentMeter label="Steps" states={states} items={['passed', 'failed']} />
      <GroupMeter label="Checks" states={states} items={items(30, 0, 10)} />
      <ShareMeter
        label="Storage"
        parts={[
          { label: 'a', value: 3 },
          { label: 'b', value: 1 },
        ]}
      />
      <ForecastMeter label="Budget" used={25} forecast={50} expected={25} />
      <DiffMeter label="report.ts" added={3} removed={1} />
    </div>,
  );
  for (const name of [/Steps/, /Checks/, /Storage/, /report/]) {
    const [first, second] = boxes(name);
    expect(first?.left, String(name)).toBeGreaterThan(second?.left ?? Infinity);
  }
  const meter = page.getByRole('img', { name: /Budget/ }).element();
  const bar = meter.getBoundingClientRect();
  expect(boxes(/Budget/).map((box) => box.right)).toEqual([bar.right, bar.right]);
  expect(meter.querySelector('.nd-meter-pin')?.getBoundingClientRect().right).toBe(bar.right - 100);
});

test('server HTML has the correct widths before the page starts', () => {
  const host = document.body.appendChild(document.createElement('div'));
  room(host);
  const html = renderToString(
    <>
      <ShareMeter
        label="Storage"
        parts={[
          { label: 'a', value: 3 },
          { label: 'b', value: 1 },
        ]}
      />
      <ForecastMeter label="Budget" used={25} forecast={50} expected={75} />
    </>,
  );
  expect(html).not.toContain('style=');
  host.append(...new DOMParser().parseFromString(html, 'text/html').body.children);
  expect(widths(/Storage/)).toEqual([299, 100]);
  expect(widths(/Budget/)).toEqual([200, 100]);
  const bar = page
    .getByRole('img', { name: /Budget/ })
    .element()
    .getBoundingClientRect();
  expect(host.querySelector('.nd-meter-pin')?.getBoundingClientRect().left).toBe(bar.left + 300);
  host.remove();
});

function budget(used: number): React.ReactElement {
  return (
    <div ref={room}>
      <ForecastMeter label="Budget" used={used} forecast={80} expected={used} />
    </div>
  );
}

test('a change of a value shows at once', async () => {
  const screen = await render(budget(20));
  await screen.rerender(budget(60));
  expect(document.getAnimations()).toEqual([]);
  expect(boxes(/Budget/).map((box) => box.width)).toEqual([320, 240]);
});

test.each([
  ['small', 4],
  ['medium', 6],
  ['large', 8],
] as const)('a %s meter is %d px high', async (size, height) => {
  setLook('transit', 'light');
  await render(<Meter label="Budget" value={1} size={size} />);
  expect(page.getByRole('meter').element().getBoundingClientRect().height).toBe(height);
});
