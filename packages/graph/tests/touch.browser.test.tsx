// A real finger on a graph in a text. Only Chromium can act as a phone here.
import '../src/styles.css';
import './tall.css';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cdp, page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { drawn, finger } from '../../ui/tests/finger.ts';
import { setLook } from '../../ui/tests/setup.ts';
import { barOf } from '../src/bar.ts';
import { Graph, GraphPicture, GraphTranslation, type GraphProps } from '../src/index.ts';
import { layoutGraph } from '../src/layout.ts';
import { MermaidBlock } from '../src/mermaid/index.ts';
import { ready } from './parts.tsx';

vi.setConfig({ testTimeout: 40_000 });
const slow = { timeout: 15_000 };
const wait = (time: number): Promise<void> =>
  new Promise((done) => {
    setTimeout(done, time);
  });

type Point = readonly [number, number];
/** The finger of the browser itself, so that the browser decides if the page scrolls and if it is a click. */
async function send(type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: Point[]): Promise<void> {
  const { left = 0, top = 0 } = window.frameElement?.getBoundingClientRect() ?? {};
  await cdp().send('Input.dispatchTouchEvent', {
    type,
    touchPoints: points.map(([x, y], id) => ({ x: left + x, y: top + y, id })),
  });
}
async function swipe([x, y]: Point, way: number): Promise<void> {
  await send('touchStart', [x, y]);
  for (let step = 1; step <= 4; step++) {
    await send('touchMove', [x, y - (way * step) / 4]);
    await drawn(1);
  }
  // The finger stands still at the end. Without it, the page can roll on, and then the next tap only stops the page.
  await wait(100);
  await send('touchEnd');
  await drawn();
}
async function tap(point: Point, time = 0): Promise<void> {
  await send('touchStart', point);
  if (time > 0) await wait(time);
  await send('touchEnd');
}
const middle = (element: Element | null | undefined): Point => {
  if (!element) throw new Error('There is no such part.');
  const { left, top, width, height } = element.getBoundingClientRect();
  return [left + width / 2, top + height / 2];
};
/** A graph in the middle of a long page. */
const inText = (graph: ReactElement): ReactElement => (
  <div className="touch-page">
    <p>Before</p>
    {graph}
  </div>
);

const seen = (selector: string, root: ParentNode = document): Element[] =>
  [...root.querySelectorAll(selector)].filter((one) => one.getBoundingClientRect().width > 0);
const last = (selector: string): Element => {
  const found = document.querySelector(selector);
  if (!found) throw new Error(`There is no ${selector}.`);
  return found;
};

const steps = layoutGraph(
  [
    { id: 'read', label: 'Read', href: '#read' },
    { id: 'check', label: 'Check' },
    { id: 'write', label: 'Write' },
  ],
  [
    { from: 'read', to: 'check', label: 'then' },
    { from: 'check', to: 'write' },
  ],
  { direction: 'down' },
);
const Text = (props: Partial<GraphProps>): ReactElement => (
  <Graph
    ref={(element) => element?.style.setProperty('--nd-graph-height', '390px')}
    label="Steps"
    {...steps}
    direction="down"
    embedded
    {...props}
  />
);
const flow = 'flowchart TD\n read[Read] -->|then| check[Check] --> write[Write]';

const node = (id: string, x: number, y: number) => ({ id, label: `Step ${id}`, position: { x, y } });
const names = ['a', 'b', 'c', 'd', 'e'];
const line = names.slice(1).map((to, at) => ({ from: names[at] ?? '', to }));
const kinds = ['goes down', 'goes to the side', 'fills its box', 'has a node in each corner'] as const;
/** Each form has different free corners. */
const forms = {
  'goes down': { nodes: names.map((id, at) => node(id, 0, at * 100)), edges: line, direction: 'down' },
  'goes to the side': {
    nodes: names.map((id, at) => node(id, at * 190, 0)),
    edges: line,
    direction: 'right',
  },
  'fills its box': {
    nodes: names.flatMap((id, at) => [0, 1].map((side) => node(`${id}${String(side)}`, side * 170, at * 74))),
    edges: [],
    direction: 'down',
  },
  'has a node in each corner': {
    nodes: [node('a', 0, 0), node('b', 230, 0), node('c', 0, 340), node('d', 230, 340)],
    edges: [{ from: 'a', to: 'd' }],
    direction: 'down',
  },
} as const satisfies Record<(typeof kinds)[number], Pick<GraphProps, 'nodes' | 'edges' | 'direction'>>;

/** The names of the nodes that lie below a button which a person sees. */
const covered = (): string[] => {
  const buttons = seen('.nd-graph-controls button').filter((one) =>
    one.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
  );
  return seen('.nd-graph-node')
    .filter((one) => {
      const a = one.getBoundingClientRect();
      return buttons.some((button) => {
        const b = button.getBoundingClientRect();
        return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      });
    })
    .map(({ textContent }) => textContent.trim());
};
const shownButtons = (): string[] =>
  seen('.nd-graph-controls button')
    .filter((one) => one.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
    .map((one) => one.getAttribute('aria-label') ?? one.textContent);
/** The place of each node by its name. The live graph has only the ones in the view. */
const places = (): Record<string, number[]> =>
  Object.fromEntries(
    seen('.nd-graph-node').map((one) => {
      const { left, top, width } = one.getBoundingClientRect();
      return [one.textContent.trim(), [left, top, width].map((value) => Math.round(value * 10) / 10)];
    }),
  );

/** The live graph never starts, so the picture stays. */
const pictureOnly = (): (() => void) => {
  const timer = setInterval(() => document.dispatchEvent(new Event('scroll')), 30);
  return () => clearInterval(timer);
};

describe.skipIf(server.browser !== 'chromium')('a finger on a graph in a text', () => {
  beforeEach(async () => {
    setLook('paper', 'light');
    await finger(true);
    document.body.style.blockSize = '3000px';
    window.scrollTo(0, 0);
  });
  afterEach(async () => {
    document.documentElement.removeAttribute('dir');
    document.body.style.blockSize = '';
    await finger(false);
    await page.viewport(800, 700);
  });

  describe.each([
    [390, 'ltr'],
    [360, 'ltr'],
    [390, 'rtl'],
  ] as const)('at %i px, %s', (width, dir) => {
    beforeEach(async () => {
      document.documentElement.dir = dir;
      await page.viewport(width, 780);
    });

    test.each([
      ['a live graph', <Text key="a" />, true],
      ['a live graph whose nodes can move', <Text key="b" onMove={vi.fn<() => void>()} />, true],
      ['a picture', <Text key="c" />, false],
      ['a live flowchart', <MermaidBlock key="d" text={flow} defaultView="live" />, true],
      ['the picture of a flowchart', <MermaidBlock key="e" text={flow} />, true],
    ])('one finger scrolls the page from each part of %s', async (_, graph, isLive) => {
      const stop = isLive ? () => undefined : pictureOnly();
      const screen = await render(inText(graph));
      if (isLive) await ready(screen.container);
      else await expect.poll(() => document.querySelector('.nd-graph-stage[data-placed]')).not.toBeNull();
      await drawn();
      const parts: Record<string, () => Point> = {
        node: () => middle(seen('.nd-graph-node')[0]),
        label: () => middle(seen('.nd-graph-label')[0]),
        edge: () => {
          const [a, b] = seen('.nd-graph-node')
            .slice(-2)
            .map((one) => one.getBoundingClientRect());
          return [((a?.left ?? 0) + (a?.right ?? 0)) / 2, ((a?.bottom ?? 0) + (b?.top ?? 0)) / 2];
        },
        ground: () => {
          const { left, top, height } = last('.nd-graph, .nd-diagram-press').getBoundingClientRect();
          return [left + 8, top + height / 2];
        },
      };
      const moved: Record<string, boolean> = {};
      for (const [name, at] of Object.entries(parts)) {
        window.scrollTo(0, 0);
        await drawn();
        await swipe(at(), 160);
        moved[name] = window.scrollY > 60;
      }
      stop();
      expect(moved).toEqual({ node: true, label: true, edge: true, ground: true });
    });

    test('a tap selects a node or follows its link', async () => {
      const change = vi.fn<(ids: readonly string[]) => void>();
      const move = vi.fn<() => void>();
      await render(inText(<Text onSelectedChange={change} onMove={move} />));
      await ready(document.body);
      await tap(middle(seen('.nd-graph-node').find((one) => one.textContent.includes('Check'))));
      await expect.poll(() => change.mock.calls).toEqual([[['check']]]);
      expect(move).not.toHaveBeenCalled();
    });

    test('a tap follows a link of a picture', async () => {
      const follow = vi.fn<(event: Event) => void>((event) => event.preventDefault());
      document.addEventListener('click', follow, { once: true });
      await render(inText(<GraphPicture label="Steps" {...steps} direction="down" />));
      await drawn();
      await tap(middle(seen('.nd-graph-item a')[0]));
      await expect.poll(() => follow.mock.calls.length, slow).toBe(1);
      const { target } = follow.mock.calls[0]?.[0] ?? {};
      expect(target instanceof Node && last('a[href="#read"]').contains(target)).toBe(true);
    });

    test.each(kinds)(
      'no button is there for a graph that %s, until two fingers changed the view',
      async (kind) => {
        await render(inText(<Text {...forms[kind]} />));
        await ready(document.body);
        await wait(100);
        const first = places();
        await tap(middle(seen('.nd-graph-node')[1]));
        await expect.poll(() => document.querySelector('.react-flow__node.selected'), slow).not.toBeNull();
        await wait(300);
        expect(shownButtons()).toEqual([]);
        await swipe(middle(seen('.nd-graph-node')[1]), 40);
        expect(shownButtons()).toEqual([]);

        const [x, y] = middle(last('.nd-graph'));
        await send('touchStart', [x - 30, y], [x + 30, y]);
        for (let step = 1; step <= 5; step++) {
          await send('touchMove', [x - 30 - step * 6, y], [x + 30 + step * 6, y]);
          await drawn(1);
        }
        await send('touchEnd');
        await expect.poll(shownButtons, slow).toEqual(['Reset view']);
        await wait(300);
        const button = seen('.nd-graph-back button')[0];
        const { width: w = 0, height: h = 0 } = button?.getBoundingClientRect() ?? {};
        expect(Math.min(w, h)).toBeGreaterThanOrEqual(44);
        await tap(middle(button));
        await expect.poll(shownButtons, slow).toEqual([]);
        window.scrollTo(0, 0);
        await wait(300);
        const again = places();
        for (const [name, place] of Object.entries(again)) expect([name, place]).toEqual([name, first[name]]);
        expect(Object.keys(again).length).toBeGreaterThan(1);
      },
    );

    test('a hold on a drawing does not open the large view, and a tap does', async () => {
      await render(inText(<MermaidBlock text={flow} />));
      await ready(document.body);
      const at = middle(last('.nd-diagram-press'));
      await tap(at, 700);
      await wait(300);
      expect(document.querySelector('.nd-zoom-view')).toBeNull();
      await swipe(at, 100);
      await wait(200);
      expect(document.querySelector('.nd-zoom-view')).toBeNull();
      window.scrollTo(0, 0);
      await drawn();
      await tap(at);
      await expect.poll(() => document.querySelector('.nd-zoom-view'), slow).not.toBeNull();
    });
  });
});

const isOver = (): boolean => document.querySelector('.nd-graph')?.matches(':hover') ?? false;
const hover = async (): Promise<void> => {
  let at = 0;
  await expect
    .poll(async () => {
      at = (at + 1) % 20;
      await userEvent.hover(last('.nd-graph'), { position: { x: 120 + at, y: 6 } });
      return isOver();
    }, slow)
    .toBe(true);
  await wait(300);
};
/** Only a device with a mouse has the bar. Firefox and WebKit have one in each test. */
describe('a mouse on a graph in a text', () => {
  beforeEach(() => {
    setLook('paper', 'light');
  });
  afterEach(async () => {
    document.documentElement.removeAttribute('dir');
    await page.viewport(800, 700);
  });

  describe.each(['paper', 'transit'] as const)('%s', (look) => {
    test.each(
      kinds.flatMap((kind) =>
        (
          [
            [390, 'ltr'],
            [720, 'ltr'],
            [720, 'rtl'],
          ] as const
        ).map(([width, dir]) => [kind, width, dir] as const),
      ),
    )('no button covers a node of a graph that %s, at %i px, %s', async (kind, width, dir) => {
      setLook(look, 'light');
      document.documentElement.dir = dir;
      await page.viewport(width, 700);
      const stop = pictureOnly();
      await render(<Text {...forms[kind]} />);
      await expect.poll(() => document.querySelector('.nd-graph-stage[data-placed]')).not.toBeNull();
      const picture = places();
      stop();
      await ready(document.body);
      await wait(100);
      const now = places();
      expect(Object.keys(now).length).toBeGreaterThan(1);
      for (const [name, place] of Object.entries(now))
        for (const [at, value] of place.entries())
          expect(Math.abs(value - (picture[name]?.[at] ?? 0))).toBeLessThanOrEqual(0.5);
      await hover();
      expect(covered()).toEqual([]);
      expect(shownButtons()).toHaveLength(4);
      await userEvent.click(last('.nd-graph'), { position: { x: 120, y: 4 } });
      seen('.react-flow__node')
        .at(-1)
        ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect(covered()).toEqual([]);
    });
  });

  test('its bar has the size that the first view knows, also with a long word', async () => {
    for (const look of ['paper', 'transit'] as const)
      for (const fit of ['Fit', 'Gesamten Graphen anzeigen', '全体を表示']) {
        setLook(look, 'light');
        const screen = await render(
          <GraphTranslation words={{ fit }}>
            <Text {...forms['goes down']} />
          </GraphTranslation>,
        );
        await ready(document.body);
        const { width, height } = last('.nd-graph-controls').getBoundingClientRect();
        const known = barOf(fit, 16);
        expect(known.width).toBeGreaterThanOrEqual(width);
        expect(known.width).toBeLessThan(width * 1.4);
        expect(known.height).toBeGreaterThanOrEqual(height);
        await screen.unmount();
      }
  });
});
