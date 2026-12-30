import '../src/styles.css';
import './tall.css';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { setLook } from '../../ui/tests/setup.ts';
import { Mermaid, MermaidBlock, type MermaidFault } from '../src/mermaid/index.ts';
import { enqueue } from '../src/mermaid/queue.ts';
import type { GraphSize } from '../src/types.ts';
import { real } from './mermaid-real.ts';

vi.setConfig({ testTimeout: 40_000 });
const slow = { timeout: 25_000 };

let place = 0;
beforeEach(async () => {
  place += 1;
  await page.viewport(1000, 700);
  setLook('paper', 'light');
  window.scrollTo(0, 0);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, 'hidden');
});

/** A text that no other test has, so no height of it is known. */
const own = (text: string): string => `${text}\n%% ${String(place)}`;
const flow = (name: string): string => own(`flowchart LR\n a[${name}] --> b --> c`);
const drawings = (root: Element): number =>
  root.querySelectorAll('.nd-graph-drawing, .nd-mermaid-drawing, .nd-graph-live').length;
const wait = (time: number): Promise<void> =>
  new Promise((done) => {
    setTimeout(done, time);
  });
const bodies = (root: Element): HTMLElement[] => [
  ...root.querySelectorAll<HTMLElement>('.nd-diagram-body, figure.nd-mermaid'),
];
const heightOf = (element: Element | undefined): number => element?.getBoundingClientRect().height ?? 0;

type Shown = (text: string, onDrawn?: (size: GraphSize) => void, ahead?: boolean) => ReactElement;
const ways: Record<string, Shown> = {
  Mermaid: (text, onDrawn, ahead) => <Mermaid text={text} onDrawn={onDrawn} ahead={ahead} />,
  'a picture': (text, onDrawn, ahead) => <MermaidBlock text={text} onDrawn={onDrawn} ahead={ahead} />,
  'a live graph': (text, onDrawn, ahead) => (
    <MermaidBlock text={text} onDrawn={onDrawn} ahead={ahead} defaultView="live" />
  ),
};
const long = `flowchart TD\n${Array.from({ length: 70 }, (_, at) => `n${String(at)} --> n${String((at * 7 + 1) % 70)}`).join('\n')}`;

/** In a narrow place, the first two of them go down. */
const sideways = [5, 9, 20].map(
  (count) => `flowchart LR\n${Array.from({ length: count }, (_, at) => `s${String(at)}`).join(' --> ')}`,
);

/** As Chromium on a computer that is too busy: the page never has free time. */
const onlyLate: typeof requestIdleCallback = (run, { timeout = 0 } = {}) =>
  window.setTimeout(() => run({ didTimeout: true, timeRemaining: () => 0 }), timeout);

describe('ahead', () => {
  test.each(
    Object.entries(ways).flatMap(([name, way]) =>
      ['wide', 'chart-box narrow'].map((box) => [name, box, way] as const),
    ),
  )('%s in a %s place: the height is the one of the real drawing', async (_, box, way) => {
    const texts = [...Object.values(real), long, ...sideways].map(own);
    const known = new Map<string, number>();
    const screen = await render(
      <div className={box}>
        <div className="far" />
        {texts.map((text) => (
          <div key={text}>{way(text, ({ height }) => known.set(text, height), true)}</div>
        ))}
      </div>,
    );
    await expect.poll(() => known.size, slow).toBe(texts.length);
    // The part tells the height before its place has it.
    await wait(100);
    // Nothing of them is in the page, but each place has its height.
    expect(drawings(screen.container)).toBe(0);
    const places = bodies(screen.container).map(heightOf);
    const early = texts.map((text) => known.get(text) ?? 0);
    const wrong: string[] = [];
    for (const [at, element] of bodies(screen.container).entries()) {
      element.scrollIntoView();
      await expect.poll(() => drawings(element), slow).toBeGreaterThan(0);
      await wait(60);
      const now = heightOf(element);
      if (Math.abs(now - (early[at] ?? 0)) > 1.5 || Math.abs(now - (places[at] ?? 0)) > 1.5)
        wrong.push(
          `${texts[at]?.slice(0, 15) ?? ''}: ${String(early[at])}, ${String(places[at])}, ${String(now)}`,
        );
    }
    expect(wrong).toEqual([]);
  });

  test('without it, a far diagram has no height before it is near', async () => {
    const drawn = vi.fn();
    const screen = await render(
      <>
        <div className="far" />
        <MermaidBlock text={flow('No')} onDrawn={drawn} />
      </>,
    );
    await wait(1200);
    expect(drawn).not.toHaveBeenCalled();
    expect(drawings(screen.container)).toBe(0);
  });

  test('the one that is nearest to the window comes first, also after a jump', async () => {
    const order: number[] = [];
    await render(
      <>
        {Array.from({ length: 12 }, (_, at) => (
          <div key={at}>
            <MermaidBlock text={flow(`Step ${String(at)}`)} onDrawn={() => order.push(at)} ahead />
            <div className="far" />
          </div>
        ))}
      </>,
    );
    window.scrollTo(0, 6300 * 8);
    await expect.poll(() => new Set(order).size, slow).toBe(12);
    const first = [...new Set(order)];
    // The first one was in the window at the start.
    const rest = first.filter((at) => at !== 0);
    expect(rest.slice(0, 3).toSorted((a, b) => a - b)).toEqual([7, 8, 9]);
    expect(rest.at(-1)).toBe(1);
  });

  test('it waits while the person scrolls, types or presses, and while the page is hidden', async () => {
    const drawn = vi.fn();
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    const screen = await render(
      <>
        <input aria-label="Name" />
        <div className="far" />
        <MermaidBlock text={flow('Quiet')} onDrawn={drawn} ahead />
      </>,
    );
    await wait(1000);
    expect(drawn).not.toHaveBeenCalled();
    screen.getByRole('textbox').element().focus();
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.dispatchEvent(new Event('visibilitychange'));
    // The clock of the page gives the actions, so a slow computer has no long time between two of them.
    let at = 0;
    const clock = setInterval(() => {
      if (at < 4) document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
      else if (at < 8) window.scrollTo(0, at * 10);
      else document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      at += 1;
    }, 100);
    await wait(1200);
    clearInterval(clock);
    expect(drawn).not.toHaveBeenCalled();
    await expect.poll(() => drawn.mock.calls.length, slow).toBe(1);
  });

  test('a diagram near the window is first: a large far layout stops for it, and comes later', async () => {
    const far = vi.fn();
    const near = vi.fn();
    const big = own(
      `flowchart TD\n${Array.from({ length: 200 }, (_, at) => `n${String((at * 7) % 57)} --> n${String((at * 31 + 11) % 59)}`).join('\n')}`,
    );
    const Both = ({ also }: { also: boolean }) => (
      <>
        {also && <Mermaid text={flow('Now')} onDrawn={near} />}
        <div className="far" />
        <MermaidBlock text={big} onDrawn={far} ahead />
      </>
    );
    const screen = await render(<Both also={false} />);
    await wait(500);
    await screen.rerender(<Both also />);
    await expect.poll(() => near.mock.calls.length, slow).toBeGreaterThan(0);
    await expect.poll(() => far.mock.calls.length, slow).toBe(1);
  });

  test('it does not start while a near one works', async () => {
    let go: (() => void) | undefined;
    const held = new Promise<void>((done) => {
      go = done;
    });
    enqueue(() => held);
    const drawn = vi.fn();
    await render(
      <>
        <div className="far" />
        <MermaidBlock text={flow('Later')} onDrawn={drawn} ahead />
      </>,
    );
    await wait(1000);
    expect(drawn).not.toHaveBeenCalled();
    go?.();
    await expect.poll(() => drawn.mock.calls.length, slow).toBe(1);
  });

  test.each([
    ['cannot say', undefined],
    ['never says', onlyLate],
  ])('a browser that %s when it has time draws ahead too', async (_, ask) => {
    vi.stubGlobal('requestIdleCallback', ask);
    const drawn = vi.fn();
    await render(
      <>
        <div className="far" />
        <MermaidBlock text={flow('Timer')} onDrawn={drawn} ahead />
      </>,
    );
    await expect.poll(() => drawn.mock.calls.length, slow).toBe(1);
  });

  test('a wrong text says its fault once, and a height from the application needs no work', async () => {
    const faults = vi.fn<(fault: MermaidFault) => void>();
    const drawn = vi.fn();
    const screen = await render(
      <>
        <div className="far" />
        <MermaidBlock text={own('flowchart LR\n a --> ')} onFault={faults} ahead />
        <MermaidBlock text={flow('Known')} height={222} onDrawn={drawn} ahead />
      </>,
    );
    await expect.poll(() => faults.mock.calls.length, slow).toBe(1);
    expect(faults.mock.calls[0]?.[0]).toMatchObject({ kind: 'syntax', line: 2 });
    await expect.poll(() => screen.container.querySelector('.nd-mermaid-fault')).not.toBeNull();
    screen.container.querySelector('.nd-mermaid-fault')?.scrollIntoView();
    await expect.poll(() => drawn.mock.calls.length, slow).toBeGreaterThan(0);
    expect(drawn.mock.calls[0]?.[0]).not.toMatchObject({ height: 222 });
    await wait(300);
    expect(faults).toHaveBeenCalledTimes(1);
  });

  test('a height above the window does not move the text in it', async () => {
    const drawn = vi.fn();
    const screen = await render(
      <>
        {Array.from({ length: 6 }, (_, at) => (
          <MermaidBlock
            key={at}
            text={own(
              `sequenceDiagram\n${' A->>B: Hi\n'.repeat(5 + at)} Note over A,B: One<br/>two<br/>three`,
            )}
            onDrawn={drawn}
            ahead
          />
        ))}
        <div className="far" />
        <p>Here</p>
        <div className="far" />
      </>,
    );
    const text = screen.getByText('Here').element();
    text.scrollIntoView({ block: 'center' });
    const { top } = text.getBoundingClientRect();
    const tops = new Set<number>();
    const until = performance.now() + 20_000;
    while (drawn.mock.calls.length < 6 && performance.now() < until) {
      await new Promise((done) => requestAnimationFrame(done));
      tops.add(Math.round(text.getBoundingClientRect().top - top));
    }
    await wait(200);
    tops.add(Math.round(text.getBoundingClientRect().top - top));
    expect(drawn.mock.calls.length).toBeGreaterThanOrEqual(6);
    expect([...tops].filter((move) => Math.abs(move) > 1)).toEqual([]);
  });
});
