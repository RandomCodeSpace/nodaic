import '../src/styles.css';
import './tall.css';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { expectNoFaults, setLook } from '../../ui/tests/setup.ts';
import { arrange } from '../src/mermaid/arrange.ts';
import { Mermaid, type MermaidFault } from '../src/mermaid/index.ts';
import { enqueue } from '../src/mermaid/queue.ts';
import { ready } from './parts.tsx';

vi.setConfig({ testTimeout: 30_000 });
const slow = { timeout: 15_000 };

beforeEach(async () => {
  await page.viewport(1000, 900);
  setLook('paper', 'light');
});
afterEach(() => vi.restoreAllMocks());

/** Always the same numbers, as if they were random */
function numbers(): (below: number) => number {
  let last = 7;
  return (below) => {
    last = (last * 48_271) % 2_147_483_647;
    return last % below;
  };
}
const tangled = (nodes: number, edges: number, direction = 'TD'): string => {
  const next = numbers();
  return `flowchart ${direction}\n${Array.from({ length: edges }, () => `n${String(next(nodes))} --> n${String(next(nodes))}`).join('\n')}`;
};
const heightOf = (root: Element): number =>
  root.querySelector('.nd-mermaid')?.getBoundingClientRect().height ?? 0;
/** No diagram is drawn until the test calls the result, so the test sees the place before it. */
function holdDrawings(): () => void {
  let go: (() => void) | undefined;
  const held = new Promise<void>((done) => {
    go = done;
  });
  enqueue(() => held);
  return () => go?.();
}
const nodesOf = (root: Element): number => root.querySelectorAll('.nd-graph-node').length;

/** The longest time in which the page could not answer, in milliseconds. */
async function longestBlock(work: () => Promise<void>): Promise<number> {
  let [longest, last, on] = [0, performance.now(), true];
  const { port1, port2 } = new MessageChannel();
  port1.addEventListener('message', () => {
    const now = performance.now();
    longest = Math.max(longest, now - last);
    last = now;
    if (on) port2.postMessage(0);
  });
  port1.start();
  port2.postMessage(0);
  await work();
  on = false;
  return longest;
}

describe('a text that nobody checked', () => {
  test('a large flowchart gets its layout outside of the page, so the page can always answer', async () => {
    const screen = await render(<div />);
    const block = await longestBlock(async () => {
      await screen.rerender(<Mermaid text={tangled(60, 300)} />);
      await expect.poll(() => nodesOf(screen.container), slow).toBe(60);
    });
    // The layout alone needs more than a second. The rest is to show the result.
    expect(block).toBeLessThan(700);
  });

  test('a layout that needs too long stops, and the next one works', async () => {
    const next = numbers();
    const job = (nodes: number, edges: number) => ({
      nodes: Array.from({ length: nodes }, (_, at) => ({ id: String(at), label: 'x' })),
      edges: Array.from({ length: edges }, (_, at) => ({
        id: String(at),
        from: String(next(nodes)),
        to: String(next(nodes)),
      })),
      groups: [],
      gap: 36,
      sideGap: 28,
      direction: 'down' as const,
    });
    const start = performance.now();
    // On some computers, the memory of the worker comes to its end before the time.
    await expect(
      arrange(job(300, 1000), { time: 300, signal: new AbortController().signal }),
    ).rejects.toMatchObject({
      kind: expect.stringMatching(/^(?:time|limit)$/),
    });
    expect(performance.now() - start).toBeLessThan(5000);
    expect((await arrange(job(30, 50))).nodes).toHaveLength(30);
  });

  test.each<[string, string, object, Partial<MermaidFault>]>([
    // Few lines, because axe measures each line.
    ['too many characters', `flowchart LR\n${`%% ${'x'.repeat(6000)}\n`.repeat(20)}`, {}, { kind: 'limit' }],
    [
      'a smaller limit of the application',
      'flowchart LR\n a-->b',
      { limits: { text: 10 } },
      { kind: 'limit' },
    ],
    ['too many connections', tangled(20, 30), { limits: { edges: 20 } }, { kind: 'limit' }],
    ['a mistake', 'flowchart LR\n a --> ', {}, { kind: 'syntax', line: 2 }],
    ['no diagram', 'hello <b>world</b>', {}, { kind: 'syntax' }],
  ])('%s: the reason is above the text', async (_, text, props, expected) => {
    const faults = vi.fn<(fault: MermaidFault) => void>();
    const screen = await render(<Mermaid text={text} {...props} onFault={faults} />);
    await expect.poll(() => faults.mock.calls.length, slow).toBe(1);
    expect(faults.mock.calls[0]?.[0]).toMatchObject(expected);
    await expect
      .poll(() => screen.container.querySelector('.nd-mermaid-fault')?.textContent ?? '')
      .toMatch(/^The diagram could not be drawn: .{5,}/);
    expect(screen.container.querySelector('code')?.textContent).toBe(text);
    expect(screen.container.querySelector('b')).toBeNull();
    await expectNoFaults();
  });
});

const some = (count: number): string[] =>
  Array.from({ length: count }, (_, at) => `flowchart LR\n a${String(at)}[Start ${String(at)}] --> b --> c`);

describe('many diagrams', () => {
  test('only those near the view draw, and one after the other', async () => {
    const screen = await render(
      <StrictMode>
        {some(12).map((text) => (
          <div key={text} className="far">
            <Mermaid text={text} />
          </div>
        ))}
      </StrictMode>,
    );
    await expect.poll(() => nodesOf(screen.container), slow).toBe(3);
    await new Promise((done) => {
      setTimeout(done, 300);
    });
    expect(nodesOf(screen.container)).toBe(3);
    screen.container.querySelectorAll('.far')[7]?.scrollIntoView();
    await expect.poll(() => screen.container.textContent, slow).toContain('Start 7');
    await expect
      .poll(
        () => screen.container.querySelectorAll('.far')[7]?.querySelectorAll('.nd-graph-node').length,
        slow,
      )
      .toBe(3);
    expect(screen.container.querySelectorAll('.far')[5]?.querySelector('.nd-graph-node')).toBeNull();
  });

  test('a drawing that was there before is there at once, and in each look', async () => {
    const [text = ''] = some(1);
    const first = await render(<Mermaid text={text} />);
    await ready(first.container);
    await first.unmount();
    setLook('transit', 'dark');
    const again = await render(<Mermaid text={text} />);
    expect(nodesOf(again.container)).toBe(3);
  });
});

describe('nothing moves', () => {
  const texts = {
    flowchart:
      'flowchart TD\n a[Read files] --> b{Correct?}\n b -->|yes| c[Release]\n b -->|no| d[Report]\n d --> a',
    sequence: 'sequenceDiagram\n A->>B: One\n B->>A: Two\n A->>B: Three\n Note over A,B: Later',
    pie: 'pie\n "a": 4\n "b": 5',
    gantt: 'gantt\n dateFormat YYYY-MM-DD\n One :a, 2026-01-01, 3d\n Two :b, after a, 3d',
  };

  test.each(Object.entries(texts))('the place of a new %s has nearly the correct height', async (_, text) => {
    const screen = await render(<Mermaid text={text} />);
    const before = heightOf(screen.container);
    await ready(screen.container);
    expect(Math.abs(heightOf(screen.container) - before)).toBeLessThan(90);
  });

  test('a text that was drawn before gets its last height at once', async () => {
    const text = `${texts.sequence}\n A->>B: Four`;
    const first = await render(<Mermaid text={text} />);
    await ready(first.container);
    const height = heightOf(first.container);
    await new Promise((done) => {
      setTimeout(done, 100);
    });
    await first.unmount();
    // A different limit gives a new drawing, but the size is the same.
    const go = holdDrawings();
    const again = await render(<Mermaid text={text} limits={{ edges: 900 }} />);
    expect(again.container.querySelector('.nd-mermaid-place')).not.toBeNull();
    expect(Math.abs(heightOf(again.container) - height)).toBeLessThanOrEqual(1);
    go();
    await ready(again.container);
    expect(Math.abs(heightOf(again.container) - height)).toBeLessThanOrEqual(1);
  });

  test('the place is empty or has the content of the application, and `height` is its first height', async () => {
    const drawn = vi.fn<(size: { width: number; height: number }) => void>();
    const text = `${texts.sequence}\n B->>A: Five`;
    const go = holdDrawings();
    const screen = await render(
      <>
        <Mermaid text={text} height={333} onDrawn={drawn} />
        <Mermaid text={text} fallback={<p>One moment</p>} />
      </>,
    );
    const [first, second] = screen.container.querySelectorAll('.nd-mermaid');
    expect(first?.getBoundingClientRect().height).toBe(333);
    expect(first?.textContent).toBe('');
    expect(second?.textContent).toBe('One moment');
    go();
    await ready(screen.container);
    await expect.poll(() => drawn.mock.calls.length, slow).toBeGreaterThan(0);
    expect(drawn.mock.lastCall?.[0].height).toBe(Math.round(first?.getBoundingClientRect().height ?? 0));
  });

  test('a text that still grows shows as text, and draws when it is complete', async () => {
    const faults = vi.fn();
    const screen = await render(<Mermaid growing text="flowchart LR\n a --" onFault={faults} />);
    for (const text of ['flowchart LR\n a --> b', 'flowchart LR\n a --> b\n b --> c'])
      await screen.rerender(<Mermaid growing text={text} onFault={faults} />);
    await new Promise((done) => {
      setTimeout(done, 300);
    });
    expect(nodesOf(screen.container)).toBe(0);
    expect(screen.container.querySelector('code')?.textContent).toContain('b --> c');
    await screen.rerender(<Mermaid text={'flowchart LR\n a --> b\n b --> c'} onFault={faults} />);
    await expect.poll(() => nodesOf(screen.container), slow).toBe(3);
    expect(faults).not.toHaveBeenCalled();
  });
});
