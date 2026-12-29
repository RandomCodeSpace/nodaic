import '../src/styles.css';
import { useState, type ReactElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeAll, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { expectNoFaults, setLook } from '../../ui/tests/setup.ts';
import { Graph, GraphPicture, type GraphEdge, type GraphNode, type GraphProps } from '../src/index.ts';
import { layoutGraph } from '../src/layout.ts';

const nodes: readonly GraphNode[] = [
  { id: 'fetch', label: 'Fetch', detail: '4 s', tone: 'success', position: { x: 0, y: 60 } },
  { id: 'lint', label: 'Lint', detail: 'Runs', tone: 'info', position: { x: 200, y: 0 } },
  { id: 'test', label: 'Test', detail: '1 fault', tone: 'danger', position: { x: 200, y: 120 } },
  { id: 'ship', label: 'Ship', position: { x: 400, y: 60 } },
];
const edges: readonly GraphEdge[] = [
  { from: 'fetch', to: 'lint', tone: 'success' },
  { from: 'fetch', to: 'test', tone: 'danger', label: 'slow' },
  { from: 'lint', to: 'ship', open: true },
];

// A computer without a GPU needs more time than the normal second.
const slow = { timeout: 8000 };
vi.setConfig({ testTimeout: 20_000 });

const frame = (): Promise<number> => new Promise((done) => requestAnimationFrame(done));

function find(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
}
const box = (id: string): HTMLElement => find(`.react-flow__node[data-id="${id}"]`);

const shown = (name: string): boolean =>
  getComputedStyle(find(`.nd-graph-edge > .${name}`)).display !== 'none';

function focused(): string | undefined {
  const element = document.activeElement;
  return element instanceof HTMLElement ? element.dataset['id'] : undefined;
}

function Editor(): ReactElement {
  const [data, setData] = useState({ nodes, edges });
  return (
    <>
      <Graph
        label="Steps"
        {...data}
        onDelete={(gone) =>
          setData({
            nodes: data.nodes.filter((node) => !gone.nodes.includes(node)),
            edges: data.edges.filter((edge) => !gone.edges.includes(edge)),
          })
        }
      />
      <button type="button" onClick={() => setData({ nodes, edges })}>
        Undo
      </button>
    </>
  );
}

async function start(props: Partial<GraphProps> = {}): Promise<void> {
  await render(<Graph label="Steps" nodes={nodes} edges={edges} {...props} />);
  await expect.poll(() => document.querySelector('.nd-graph-live[data-ready]'), slow).not.toBeNull();
  await expect.poll(() => document.querySelector('.nd-graph-stage'), slow).toBeNull();
}

/** A drag with the events of a mouse, because each browser must get the same steps. */
async function drag(from: Element, dx: number, dy: number): Promise<void> {
  const { x, y, width, height } = from.getBoundingClientRect();
  const send = (target: EventTarget, type: string, part: number): void => {
    target.dispatchEvent(
      new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        view: window,
        clientX: x + width / 2 + dx * part,
        clientY: y + height / 2 + dy * part,
        buttons: type === 'mouseup' ? 0 : 1,
      }),
    );
  };
  send(from, 'mousedown', 0);
  for (let step = 1; step <= 50; step++) send(window.document, 'mousemove', step / 50);
  await frame();
  send(window.document, 'mouseup', 1);
  await frame();
}

// The first load of React Flow takes some seconds on a slow computer.
beforeAll(async () => {
  await import('../src/live.tsx');
}, 60_000);
beforeEach(async () => {
  await page.viewport(900, 700);
  setLook('paper', 'light');
});
afterEach(() => {
  document.documentElement.removeAttribute('dir');
});

describe('the start', () => {
  test.each(['ltr', 'rtl'])('does not move the picture of the server, %s', async (dir) => {
    document.documentElement.dir = dir;
    const graph = <Graph label="Steps" nodes={nodes} edges={edges} />;
    const host = document.body.appendChild(document.createElement('div'));
    host.append(...new DOMParser().parseFromString(renderToString(graph), 'text/html').body.children);
    const places = (selector: string): number[][] =>
      [...host.querySelectorAll(selector)].map((element) => {
        const { x, y, width } = element.getBoundingClientRect();
        return [Math.round(x), Math.round(y), Math.round(width)];
      });
    const names = (selector: string): (string | null)[] =>
      [...host.querySelectorAll(selector)].map((element) => element.textContent);
    const before = places('.nd-graph-stage .nd-graph-node');
    const order = names('.nd-graph-stage .nd-graph-name');
    expect(before).toHaveLength(4);
    const root = hydrateRoot(host, graph);
    onTestFinished(() => {
      root.unmount();
      host.remove();
    });
    await expect.poll(() => host.querySelector('.nd-graph-stage'), slow).toBeNull();
    const after = places('.nd-graph-live .nd-graph-node');
    const next = names('.nd-graph-live .nd-graph-name');
    for (const [index, name] of order.entries())
      for (const [part, value] of (before[index] ?? []).entries())
        expect(
          Math.abs((after[next.indexOf(name)]?.[part] ?? Infinity) - value),
          String(name),
        ).toBeLessThanOrEqual(1);
  });

  test('keeps the picture if the script cannot load', async () => {
    await render(<GraphPicture label="Steps" nodes={nodes} edges={edges} />);
    await expect.element(page.getByRole('img', { name: 'Steps' })).toBeVisible();
    await expectNoFaults();
  });
});

describe.each(['paper', 'transit'])('%s', (look) => {
  test.each(['light', 'dark'])('has no accessibility fault, %s', async (scheme) => {
    setLook(look, scheme);
    await start({ onMove: vi.fn(), onConnect: vi.fn(), minimap: true, defaultSelected: ['lint'] });
    await expectNoFaults();
  });

  test('shows its own form', async () => {
    setLook(look, 'light');
    await start();
    const [own, other] = look === 'paper' ? (['curve', 'metro'] as const) : (['metro', 'curve'] as const);
    expect(shown(`nd-graph-${own}`)).toBe(true);
    expect(document.querySelector(`.nd-graph-live .nd-graph-edge .nd-graph-${other}`)).toBeNull();
    // The look can change without React.
    setLook(look === 'paper' ? 'transit' : 'paper', 'light');
    await expect.poll(() => document.querySelector(`.nd-graph-edge > .nd-graph-${other}`)).not.toBeNull();
  });
});

test('follows the scheme of the page, not the one of the system', async () => {
  setLook('paper', 'dark');
  await start();
  expect(getComputedStyle(find('.react-flow .nd-graph-node')).color).toBe('rgb(242, 238, 229)');
});

describe('the selection', () => {
  test('starts with the default, and a click changes it', async () => {
    const onSelectedChange = vi.fn();
    await start({ defaultSelected: ['lint'], onSelectedChange });
    expect(document.querySelectorAll('.nd-graph-live [data-selected]')).toHaveLength(1);
    await userEvent.click(box('test'));
    expect(onSelectedChange.mock.calls).toEqual([[['test']]]);
    await expect.poll(() => box('test').querySelector('[data-selected]')).not.toBeNull();
    expect(box('lint').querySelector('[data-selected]')).toBeNull();
  });

  test('stays as the application says', async () => {
    await start({ selected: ['lint'] });
    await userEvent.click(box('test'));
    await frame();
    expect(box('test').querySelector('[data-selected]')).toBeNull();
    expect(box('lint').querySelector('[data-selected]')).not.toBeNull();
  });
});

describe('the pointer', () => {
  test('moves a node, and tells the application one time', async () => {
    const onMove = vi.fn();
    await start({ onMove });
    await drag(box('fetch'), 50, 100);
    expect(onMove).toHaveBeenCalledOnce();
    const [move] = onMove.mock.calls[0]?.[0] ?? [];
    expect(move.id).toBe('fetch');
    // React Flow starts one step late.
    expect(Math.abs(move.position.x - 50)).toBeLessThanOrEqual(3);
    expect(Math.abs(move.position.y - 160)).toBeLessThanOrEqual(3);
  });

  test('moves nothing without onMove, or if the graph is only for reading', async () => {
    const onMove = vi.fn();
    await start({ onMove, readOnly: true });
    const before = box('fetch').style.transform;
    await drag(box('fetch'), 50, 100);
    expect(onMove).not.toHaveBeenCalled();
    expect(box('fetch').style.transform).toBe(before);
  });

  test('a node goes back if the application does not take the new position', async () => {
    await start({ onMove: () => undefined });
    const before = box('fetch').style.transform;
    await drag(box('fetch'), 50, 100);
    await expect.poll(() => box('fetch').style.transform).toBe(before);
  });

  test('connects from a port to a node', async () => {
    const onConnect = vi.fn();
    await start({ onConnect });
    const port = box('test').querySelector('.source');
    if (!port) throw new Error('No port');
    const from = port.getBoundingClientRect();
    const to = box('ship').getBoundingClientRect();
    await drag(port, to.x + to.width / 2 - from.x - 12, to.y + to.height / 2 - from.y - 12);
    expect(onConnect.mock.calls).toEqual([[{ from: 'test', to: 'ship' }]]);
  });

  test('connects with a press on two ports', async () => {
    const onConnect = vi.fn();
    await start({ onConnect });
    await userEvent.click(find('[data-id="test"] .source'));
    await userEvent.click(find('[data-id="ship"] .target'));
    expect(onConnect.mock.calls).toEqual([[{ from: 'test', to: 'ship' }]]);
  });

  test('does not make a connection that is there, or that the application refuses', async () => {
    const onConnect = vi.fn();
    await start({ onConnect, canConnect: ({ from }) => from !== 'test' });
    for (const [from, to] of [
      ['test', 'ship'],
      ['lint', 'ship'],
    ] as const) {
      await userEvent.click(find(`[data-id="${from}"] .source`));
      await userEvent.click(find(`[data-id="${to}"] .target`));
      await userEvent.keyboard('{Escape}');
    }
    expect(onConnect).not.toHaveBeenCalled();
  });
});

describe('the keyboard', () => {
  test('goes along the edges, and Enter selects', async () => {
    const onSelectedChange = vi.fn();
    await start({ onSelectedChange });
    expect(document.querySelectorAll('.react-flow__node[tabindex="0"]')).toHaveLength(1);
    box('fetch').focus();
    for (const [key, id] of [
      ['{ArrowRight}', 'lint'],
      ['{ArrowDown}', 'test'],
      ['{ArrowUp}', 'lint'],
      ['{ArrowRight}', 'ship'],
      ['{ArrowRight}', 'ship'],
      ['{ArrowLeft}', 'lint'],
    ] as const) {
      await userEvent.keyboard(key);
      await expect.poll(focused).toBe(id);
    }
    await userEvent.keyboard('{Enter}');
    expect(onSelectedChange).toHaveBeenCalledExactlyOnceWith(['lint']);
    await expect.poll(() => box('lint').getAttribute('aria-label')).toBe('Lint, Runs, selected');
  });

  test('moves a node and says it', async () => {
    const onMove = vi.fn();
    await start({ onMove });
    box('fetch').focus();
    await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}');
    expect(onMove.mock.calls).toEqual([[[{ id: 'fetch', position: { x: 10, y: 60 } }]]]);
    await expect.element(page.getByRole('status')).toHaveTextContent('Moved Fetch to 10, 60.');
  });

  test('connects, and deletes a connection', async () => {
    const onConnect = vi.fn();
    const onDelete = vi.fn();
    await start({ onConnect, onDelete });
    box('fetch').focus();
    await userEvent.keyboard('c{ArrowRight}');
    await expect.poll(focused).toBe('lint');
    await userEvent.keyboard('{Enter}');
    expect(onDelete.mock.calls).toEqual([[{ nodes: [], edges: [edges[0]] }]]);
    await userEvent.keyboard('{ArrowDown}');
    await expect.poll(focused).toBe('test');
    await userEvent.keyboard('c{ArrowUp}');
    await expect.poll(focused).toBe('lint');
    await userEvent.keyboard('{Enter}');
    expect(onConnect.mock.calls).toEqual([[{ from: 'test', to: 'lint' }]]);
  });

  test('deletes a node with its edges, and the focus stays in the graph', async () => {
    await render(<Editor />);
    await expect.poll(() => document.querySelector('.nd-graph-stage'), slow).toBeNull();
    box('lint').focus();
    await userEvent.keyboard('{Enter}{Delete}');
    await expect.poll(() => document.querySelectorAll('.react-flow__node').length).toBe(3);
    await expect.poll(() => document.querySelectorAll('.react-flow__edge').length).toBe(1);
    await expect.poll(focused).toBe('fetch');
    await userEvent.click(page.getByRole('button', { name: 'Undo' }));
    await expect.poll(() => document.querySelectorAll('.react-flow__edge').length).toBe(3);
  });

  test('zooms and moves the view', async () => {
    await start();
    const percent = page.getByTitle('Zoom to 100%');
    await expect.element(percent).toHaveTextContent('100%');
    box('fetch').focus();
    await userEvent.keyboard('+');
    await expect.element(percent).toHaveTextContent('125%');
    const before = box('fetch').getBoundingClientRect().x;
    await userEvent.keyboard('{Alt>}{ArrowRight}{/Alt}');
    await expect
      .poll(() => Math.abs(before - box('fetch').getBoundingClientRect().x - 100))
      .toBeLessThanOrEqual(1);
    await userEvent.keyboard('0');
    await expect.element(percent).toHaveTextContent('100%');
  });
});

describe('a large graph', () => {
  const many: GraphNode[] = Array.from({ length: 5000 }, (_, index) => ({
    id: String(index),
    label: `Task ${String(index)}`,
    detail: 'Waits',
    position: { x: Math.floor(index / 70) * 200, y: (index % 70) * 88 },
  }));
  const lines: GraphEdge[] = many.slice(70).map(({ id }, index) => ({ from: String(index), to: id }));

  test('has only the nodes near the view in the page, also at each zoom', async () => {
    await start({ nodes: many, edges: lines, minimap: true });
    const graph = find('.nd-graph');
    // The complete graph is a canvas.
    expect(find('.nd-graph-cover').hidden).toBe(false);
    expect(graph.querySelectorAll('*').length).toBeLessThan(150);
    await userEvent.click(page.getByTitle('Zoom to 100%'));
    await expect.poll(() => find('.nd-graph-cover').hidden, slow).toBe(true);
    await expect.poll(() => graph.querySelectorAll('.react-flow__node').length, slow).toBeGreaterThan(10);
    expect(graph.querySelectorAll('.react-flow__node').length).toBeLessThan(180);
    await expect.poll(() => graph.querySelectorAll('li').length, slow).toBeGreaterThan(10);
    expect(graph.querySelectorAll('*').length).toBeLessThan(2000);
    await expectNoFaults();
  });

  test('starts at the first node without fit', async () => {
    await start({ nodes: many, edges: lines, fit: false });
    const place = find('.nd-graph').getBoundingClientRect();
    const node = box('0').getBoundingClientRect();
    expect([node.x - place.x, node.y - place.y, node.width]).toEqual([24, 24, 142]);
  });

  test('the keyboard goes to nodes that are not in the page', async () => {
    await start({ nodes: many, edges: lines });
    box('0').focus();
    for (const id of ['70', '140', '210', '280', '350', '420', '490', '560']) {
      await userEvent.keyboard('{ArrowRight}');
      await expect.poll(() => document.activeElement?.getAttribute('data-id')).toBe(id);
    }
    const place = find('.nd-graph').getBoundingClientRect();
    await expect
      .poll(() => {
        const node = box('560').getBoundingClientRect();
        return node.left >= place.left && node.right <= place.right && node.top >= place.top;
      })
      .toBe(true);
    // The browser must not scroll the box, because then the pointer and the picture differ.
    expect(
      [...document.querySelectorAll('.nd-graph, .nd-graph *')].filter((e) => e.scrollLeft !== 0),
    ).toEqual([]);
  });

  test('the list opens a node', async () => {
    const onSelectedChange = vi.fn();
    await start({ onSelectedChange });
    find('.nd-graph li:last-child button').click();
    expect(onSelectedChange).toHaveBeenCalledWith(['ship']);
    await expect.poll(() => document.activeElement?.getAttribute('data-id')).toBe('ship');
  });
});

test('from right to left, the graph goes to the left, and the positions stay the same', async () => {
  document.documentElement.dir = 'rtl';
  const onMove = vi.fn();
  await start({ onMove });
  expect(box('ship').getBoundingClientRect().x).toBeLessThan(box('fetch').getBoundingClientRect().x);
  box('fetch').focus();
  await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}');
  expect(onMove.mock.calls).toEqual([[[{ id: 'fetch', position: { x: 10, y: 60 } }]]]);
  await userEvent.keyboard('{ArrowLeft}');
  await expect.poll(() => document.activeElement?.getAttribute('data-id')).toBe('lint');
});

test('own content keeps its controls', async () => {
  const press = vi.fn();
  await start({
    onMove: vi.fn(),
    renderNode: ({ id }) =>
      id === 'lint' && (
        <button type="button" onClick={press}>
          Run
        </button>
      ),
  });
  const button = page.getByRole('button', { name: 'Run' });
  await userEvent.click(button);
  // A click does not give the focus to a button in Safari.
  button.element().focus();
  await userEvent.keyboard('{Enter}');
  expect(press).toHaveBeenCalledTimes(2);
});

test('fits at 320 pixels', async () => {
  await page.viewport(320, 600);
  const placed = layoutGraph(nodes, edges);
  await render(
    <>
      <Graph label="Steps" {...placed} />
      <GraphPicture label="Picture" {...placed} />
    </>,
  );
  await expect.poll(() => document.querySelector('.nd-graph-stage'), slow).toBeNull();
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
  expect(box(String(nodes[0]?.id)).getBoundingClientRect().width).toBeGreaterThan(95);
});
