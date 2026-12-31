// When the live graph starts, and that nothing moves then.
import '../src/styles.css';
import './tall.css';
import { StrictMode, type ReactElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { expectNoFaults, setLook } from '../../ui/tests/setup.ts';
import { Graph, type GraphProps } from '../src/index.ts';
import { layoutGraph } from '../src/layout.ts';
import { MermaidBlock } from '../src/mermaid/index.ts';
import type { GraphDirection, GraphEdge, GraphItem } from '../src/types.ts';
import { ready } from './parts.tsx';

vi.setConfig({ testTimeout: 40_000 });
const slow = { timeout: 15_000 };

beforeEach(async () => {
  await page.viewport(800, 700);
  setLook('paper', 'light');
  window.scrollTo(0, 0);
});

const wait = (time: number): Promise<void> =>
  new Promise((done) => {
    setTimeout(done, time);
  });
const chain = (count: number, direction: GraphDirection = 'right') => {
  const nodes = Array.from({ length: count }, (_, at): GraphItem => ({
    id: `n${String(at)}`,
    label: `Step ${String(at)}`,
  }));
  const edges = nodes.slice(1).map(({ id }, at): GraphEdge => ({ from: `n${String(at)}`, to: id }));
  return { ...layoutGraph(nodes, edges, { direction }), direction };
};
const small = chain(3);
const high = (height: number) => (element: HTMLElement | null) => {
  element?.style.setProperty('--nd-graph-height', `${String(height)}px`);
};
const Simple = (props: Partial<GraphProps>): ReactElement => (
  <Graph ref={high(200)} label="Steps" {...small} {...props} />
);
/** An empty place, so that the page scrolls. */
const Space = ({ size }: { size: number }): ReactElement => (
  <div
    ref={(element) => {
      if (element) element.style.blockSize = `${String(size)}px`;
    }}
  />
);
/** The nodes of the library in the page. Each start of a live graph makes some. */
const live = (): number => document.querySelectorAll('.react-flow__node').length;
const stage = (): HTMLElement => {
  const found = document.querySelector<HTMLElement>('.nd-graph-stage');
  if (!found) throw new Error('There is no picture.');
  return found;
};
const isLive = (): Promise<unknown> =>
  expect
    .poll(
      () =>
        document.querySelector('.nd-graph-live[data-ready]') !== null &&
        !document.querySelector('.nd-graph-stage'),
      slow,
    )
    .toBe(true);
/** Scrolls all the time, as a person or an answer that grows. */
const scrolling = (): (() => void) => {
  let way = 1;
  const timer = setInterval(() => {
    window.scrollBy(0, way);
    way = -way;
  }, 40);
  return () => clearInterval(timer);
};

/** The page says that it scrolls, but nothing moves: a program that presses waits for an element that stands still. */
const saying = (): (() => void) => {
  const timer = setInterval(() => document.dispatchEvent(new Event('scroll')), 40);
  return () => clearInterval(timer);
};
/** A press at the place of an element. The picture or the live graph gets it, as with a person. */
const pressAt = async (element: Element): Promise<void> => {
  const graph = document.querySelector('.nd-graph');
  if (!graph) throw new Error('There is no graph.');
  const { left, top } = graph.getBoundingClientRect();
  const place = element.getBoundingClientRect();
  const position = { x: place.left + place.width / 2 - left, y: place.top + place.height / 2 - top };
  await userEvent.click(graph, { position });
};

const scrolls = (calls: readonly (readonly unknown[])[]): number =>
  calls.filter(([type]) => type === 'scroll').length;
const Moving = ({ children }: { children: ReactNode }): ReactElement => (
  <>
    <button type="button">Before</button>
    {children}
    <Space size={3000} />
  </>
);

/**
 * React Flow draws a graph a second time, in about five steps with their own style and layout. In a long conversation, a
 * person scrolls past many graphs, and all of this work was for nothing: the scrolling was not smooth. So a graph is a
 * picture until a person can use it.
 */
describe('a live graph costs much, so it starts only when a person can use it', () => {
  test('not below the view, and soon after it is there', async () => {
    await render(
      <>
        <Space size={2000} />
        <Simple />
        <Space size={2000} />
      </>,
    );
    await wait(600);
    expect(live()).toBe(0);
    window.scrollTo(0, 1700);
    await isLive();
    expect(live()).toBe(3);
  });

  test('not while it goes past, and not while the page scrolls, for example with an answer that grows', async () => {
    await render(
      <>
        <Space size={1500} />
        <Simple />
        <Space size={6000} />
      </>,
    );
    const most: number[] = [];
    for (let top = 0; top < 5000; top += 60) {
      window.scrollTo(0, top);
      await wait(16);
      most.push(live());
    }
    await wait(400);
    expect(Math.max(...most, live())).toBe(0);
    window.scrollTo(0, 1400);
    const stop = scrolling();
    await wait(700);
    expect(live()).toBe(0);
    stop();
    await isLive();
  });

  test('a list that scrolls beside it does not hold it back', async () => {
    const screen = await render(
      <>
        <div
          data-testid="list"
          ref={(element) => {
            if (element) element.style.cssText = 'block-size: 60px; overflow: auto';
          }}
        >
          <Space size={3000} />
        </div>
        <Simple />
      </>,
    );
    const list = screen.getByTestId('list').element();
    const timer = setInterval(() => list.scrollBy(0, 3), 30);
    await isLive();
    clearInterval(timer);
  });

  test('a graph without a scroll starts by itself, one time, also in Strict Mode', async () => {
    const seen: Element[] = [];
    const watch = new MutationObserver((records) => {
      for (const { addedNodes } of records)
        for (const node of addedNodes)
          if (node instanceof Element) seen.push(...node.querySelectorAll('.react-flow__viewport'));
    });
    watch.observe(document.body, { childList: true, subtree: true });
    await render(
      <StrictMode>
        <Simple />
      </StrictMode>,
    );
    await isLive();
    await wait(400);
    watch.disconnect();
    expect(new Set(seen).size).toBe(1);
  });

  test('a graph without a picture starts at once, because there is nothing else to see', async () => {
    const many = chain(320);
    await render(
      <>
        <Space size={3000} />
        <Graph label="Large" {...many} />
      </>,
    );
    await expect.poll(() => document.querySelector('.nd-graph-live'), slow).not.toBeNull();
  });

  test('no part waits: there is no listener', async () => {
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const screen = await render(
      <>
        <Space size={3000} />
        <Simple />
        <Simple />
        <Simple />
      </>,
    );
    await wait(200);
    // One for all graphs of the page.
    expect(scrolls(add.mock.calls)).toBe(1);
    await screen.unmount();
    expect(scrolls(remove.mock.calls)).toBe(scrolls(add.mock.calls));
    add.mockRestore();
    remove.mockRestore();
  });
});

describe('a person who wants to use the graph does not wait, also while the page scrolls', () => {
  test('by a real movement of the pointer, but not by a page that moves below a pointer that is still', async () => {
    await render(
      <Moving>
        <Simple />
      </Moving>,
    );
    const stop = scrolling();
    await wait(200);
    // A browser sends these if an element comes below the pointer. They are no wish of the person.
    for (const type of ['pointerover', 'pointerenter', 'mouseover', 'mouseenter'])
      stage().dispatchEvent(
        new PointerEvent(type, { bubbles: true, clientX: 60, clientY: 80, screenX: 60, screenY: 80 }),
      );
    // Some also send a movement of nothing.
    for (let at = 0; at < 2; at++)
      stage().dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          clientX: 60,
          clientY: 80 + at,
          screenX: 60,
          screenY: 80,
        }),
      );
    await wait(400);
    expect(live()).toBe(0);
    await userEvent.hover(stage(), { position: { x: 100, y: 60 } });
    await isLive();
    stop();
  });

  test('a press that starts it also selects the node', async () => {
    const change = vi.fn<(ids: readonly string[]) => void>();
    await render(
      <Moving>
        <Simple onSelectedChange={change} />
      </Moving>,
    );
    const stop = saying();
    await wait(200);
    expect(live()).toBe(0);
    const name = [...stage().querySelectorAll<HTMLElement>('.nd-graph-name')].find(
      ({ textContent }) => textContent.trim() === 'Step 1',
    );
    if (!name) throw new Error('There is no step.');
    await pressAt(name);
    await isLive();
    stop();
    expect(change.mock.calls).toEqual([[['n1']]]);
    expect(document.querySelector('.react-flow__node.selected')?.textContent.trim()).toBe('Step 1');
  });

  test('the press on a button of the application in a node still counts', async () => {
    const press = vi.fn<() => void>();
    await render(
      <Moving>
        <Simple
          renderNode={({ id }) =>
            id === 'n1' && (
              <button type="button" onClick={press}>
                Open
              </button>
            )
          }
        />
      </Moving>,
    );
    const stop = saying();
    await wait(200);
    await pressAt(page.getByRole('button', { name: 'Open' }).first().element());
    await isLive();
    stop();
    expect(press).toHaveBeenCalledTimes(1);
  });

  test('a press that the browser gives to the drawing still finds the button and the node below it', async () => {
    const press = vi.fn<() => void>();
    const change = vi.fn<(ids: readonly string[]) => void>();
    await render(
      <Moving>
        <Simple
          onSelectedChange={change}
          renderNode={({ id }) =>
            id === 'n1' && (
              <button type="button" onClick={press}>
                Open
              </button>
            )
          }
        />
      </Moving>,
    );
    const stop = saying();
    const drawing = stage().querySelector('.nd-graph-drawing');
    const click = (element: Element): void => {
      const { left, top, width, height } = element.getBoundingClientRect();
      const place = { clientX: left + width / 2, clientY: top + height / 2 };
      drawing?.dispatchEvent(new MouseEvent('click', { bubbles: true, ...place }));
    };
    click(page.getByRole('button', { name: 'Open' }).first().element());
    expect(press).toHaveBeenCalledTimes(1);
    const last = [...stage().querySelectorAll('.nd-graph-item')].at(-1);
    if (last) click(last);
    await expect.poll(() => change.mock.calls).toEqual([[['n1']], [['n2']]]);
    stop();
  });

  // A press that begins on the picture needs the picture for its click.
  test('the picture goes away in the same moment in which the live graph is ready', async () => {
    let pictures = -1;
    await render(<Simple />);
    const watch = new MutationObserver(() => {
      if (pictures < 0 && document.querySelector('.nd-graph-live[data-ready]'))
        pictures = document.querySelectorAll('.nd-graph-stage').length;
    });
    watch.observe(document.body, { subtree: true, attributeFilter: ['data-ready'] });
    await isLive();
    watch.disconnect();
    expect(pictures).toBe(0);
  });

  test('the picture waits for the late click of a finger', async () => {
    await render(
      <Moving>
        <Simple />
      </Moving>,
    );
    const finger = { bubbles: true, isPrimary: true, button: 0, pointerType: 'touch' };
    const target = stage();
    target.dispatchEvent(new PointerEvent('pointerdown', finger));
    await expect.poll(live, slow).toBe(3);
    await wait(200);
    // React Flow makes its nodes visible by itself. Here they would take the end of the press, and no node gets a click.
    const node = [...document.querySelectorAll('.react-flow__node')][1];
    const { left = 0, top = 0, width = 0, height = 0 } = node?.getBoundingClientRect() ?? {};
    expect(target.contains(document.elementFromPoint(left + width / 2, top + height / 2))).toBe(true);
    target.dispatchEvent(new PointerEvent('pointerup', finger));
    await wait(120);
    expect(document.contains(target)).toBe(true);
    target.click();
    await isLive();
  });

  test('a drag that starts on the picture moves the node of the live graph', async () => {
    const move = vi.fn<() => void>();
    await render(
      <Moving>
        <Simple onMove={move} />
      </Moving>,
    );
    const stop = scrolling();
    await wait(200);
    const name = [...stage().querySelectorAll<HTMLElement>('.nd-graph-name')][1];
    const { left = 0, top = 0 } = name?.getBoundingClientRect() ?? {};
    const at = (type: string, x: number, buttons = 1): void => {
      const place = {
        bubbles: true,
        cancelable: true,
        clientX: left + x,
        clientY: top + 5,
        screenX: left + x,
        screenY: top + 5,
      };
      const target = document.elementFromPoint(left + x, top + 5) ?? document.body;
      target.dispatchEvent(
        new PointerEvent(`pointer${type}`, {
          ...place,
          pointerId: 1,
          isPrimary: true,
          pointerType: 'mouse',
          buttons,
          button: type === 'move' ? -1 : 0,
        }),
      );
      target.dispatchEvent(new MouseEvent(`mouse${type}`, { ...place, buttons, view: window }));
    };
    stop();
    at('down', 0);
    at('move', 8);
    await isLive();
    for (const x of [12, 30, 60]) {
      at('move', x);
      await wait(30);
    }
    at('up', 60, 0);
    await expect.poll(() => move.mock.calls.length, slow).toBe(1);
  });

  test('the Tab key goes to the graph, and its focus goes on to the node', async () => {
    await render(
      <Moving>
        <Simple />
      </Moving>,
    );
    const stop = scrolling();
    await wait(200);
    page.getByRole('button', { name: 'Before' }).element().focus();
    await userEvent.keyboard('{Tab}');
    await isLive();
    stop();
    expect(document.activeElement?.classList).toContain('react-flow__node');
    await userEvent.keyboard('{ArrowRight}');
    await expect.poll(() => document.activeElement?.textContent.trim(), slow).toBe('Step 1');
  });

  test('the picture has no accessibility fault', async () => {
    await render(
      <Moving>
        <Simple />
      </Moving>,
    );
    const stop = scrolling();
    await wait(200);
    expect(stage().tabIndex).toBe(0);
    await expectNoFaults();
    stop();
  });
});

const groups = `flowchart LR
  subgraph web [Browser]
    ui[Page] --> cache[(Local store)]
  end
  subgraph api [Server]
    gate[Gateway] --> work[Worker]
  end
  ui -->|HTTPS| gate
  work -.->|event| ui`;
const flow = 'flowchart LR\n a[Question] --> b[Search] --> c[Read] --> d[Check] --> e[Answer]';
const long = `flowchart LR\n ${Array.from({ length: 16 }, (_, at) => `s${String(at)}[Step ${String(at)}]`).join(' --> ')}`;
const cases: Record<string, ReactElement> = {
  'four nodes in a text': <Graph ref={high(174)} label="Steps" {...chain(4)} embedded />,
  'four nodes': <Graph ref={high(300)} label="Steps" {...chain(4)} />,
  'larger than its box': <Graph ref={high(260)} label="Steps" {...chain(9)} />,
  'much larger than its box': <Graph ref={high(260)} label="Steps" {...chain(24)} />,
  'from top to bottom': <Graph ref={high(260)} label="Steps" {...chain(6, 'down')} />,
  'with a minimap': <Graph ref={high(300)} label="Steps" {...chain(6)} minimap />,
  'without buttons': <Graph ref={high(300)} label="Steps" {...chain(6)} controls={false} />,
  'a flowchart that can go down': <MermaidBlock text={flow} defaultView="live" />,
  'a flowchart with groups': <MermaidBlock text={groups} defaultView="live" />,
  'a flowchart that is cut': <MermaidBlock text={long} defaultView="live" />,
};

/** The box of each node and of the name of the library, from the corner of the graph. */
function boxesOf(root: Element, selector: string): Map<string, number[]> {
  const graph = root.querySelector('.nd-graph')?.getBoundingClientRect();
  if (!graph) throw new Error('There is no graph.');
  return new Map(
    [...root.querySelectorAll(selector)].map((element) => {
      const { left, top, width, height } = element.getBoundingClientRect();
      const name = element.querySelector('.nd-graph-name') ?? element;
      return [name.textContent.trim(), [left - graph.left, top - graph.top, width, height]];
    }),
  );
}

/**
 * The live graph can start some time after the picture, in front of the eyes of a person. A different size or place would be
 * a jump. The picture follows the live graph, and never the other way round.
 */
describe.each([
  [390, 'ltr'],
  [390, 'rtl'],
  [600, 'ltr'],
  [1000, 'rtl'],
] as const)(
  'the picture and the live graph have the same place, or a person sees a jump: %i px, %s',
  (width, dir) => {
    test.each(Object.entries(cases))('%s', async (_, part) => {
      await page.viewport(width, 700);
      const box = document.createElement('div');
      box.dir = dir;
      document.body.append(box);
      const stop = saying();
      const screen = await render(
        <>
          {part}
          <Space size={3000} />
        </>,
        { container: box },
      );
      await expect.poll(() => box.querySelector('.nd-graph-stage'), slow).not.toBeNull();
      // The first drawing has the width of the last diagram until the browser says the right one, in its first picture.
      for (let at = 0; at < 2; at += 1) await new Promise(requestAnimationFrame);
      const picture = (): Map<string, number[]> =>
        boxesOf(box, '.nd-graph-stage .nd-graph-node, .nd-graph-by');
      // A slow server needs more time for the drawing with the right width.
      let before = picture();
      let last = '';
      while (last !== JSON.stringify([...before])) {
        last = JSON.stringify([...before]);
        await wait(100);
        before = picture();
      }
      expect(live()).toBe(0);
      const cut = box.querySelector<HTMLElement>('.nd-graph-drawing')?.dataset['cut'];
      stop();
      await ready(box);
      const after = boxesOf(box, '.react-flow__node .nd-graph-node, .react-flow__attribution');
      expect(after.size).toBeGreaterThan(1);
      for (const [name, place] of after) {
        const old = before.get(name);
        const far = Math.max(...place.map((value, at) => Math.abs(value - (old?.[at] ?? Infinity))));
        expect(far, `${name}: ${String(old)}, ${String(place)}`).toBeLessThanOrEqual(0.5);
      }
      // The sides with a soft edge are the same. The drawing turns around with the CSS.
      const own = box.querySelector<HTMLElement>('.nd-graph-live')?.dataset['cut'];
      const turned = cut?.replace(/left|right/g, (side) => (side === 'left' ? 'right' : 'left'));
      expect(dir === 'rtl' ? turned : cut).toBe(own);
      await screen.unmount();
      box.remove();
    });
  },
);
