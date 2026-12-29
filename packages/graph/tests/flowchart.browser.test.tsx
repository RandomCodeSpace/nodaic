import '../src/styles.css';
import './tall.css';
import { useState, type ReactElement } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { expectNoFaults, setLook } from '../../ui/tests/setup.ts';
import { Graph, GraphPicture, type GraphNode, type GraphProps } from '../src/index.ts';
import { readFlowchart } from '../src/mermaid/index.ts';
import { labelLetter, textWidth } from '../src/text.ts';

const slow = { timeout: 8000 };
vi.setConfig({ testTimeout: 20_000 });

const shop = `flowchart LR
  subgraph shop [Shop of the customer]
    order(Order) --> pay{Paid?}
    subgraph bank [Bank]
      card[(Cards)] --> check[Check]
    end
    pay -->|ask| card
  end
  subgraph store [Store]
    pack[Pack] --> send([Send])
  end
  check -->|yes| pack
  shop --> store
  send --> home[Home]
  bank -.-> log[[Log]]
  click home "https://example.org/shop"`;

function find(selector: string, root: ParentNode = document): HTMLElement {
  const element = root.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
}
const nodeOf = (id: string): HTMLElement => find(`.react-flow__node[data-id="${id}"]`);
const box = (id: string): DOMRect => nodeOf(id).getBoundingClientRect();
const at = (id: string, x: number, y: number): GraphNode => ({ id, label: id, position: { x, y } });
const frame = (): Promise<number> => new Promise((done) => requestAnimationFrame(done));

function Editor({ text }: { text: string }): ReactElement {
  const { nodes: first, edges, groups, direction } = readFlowchart(text);
  const [nodes, setNodes] = useState(first);
  const onMove: GraphProps['onMove'] = (moves) =>
    setNodes((old) => old.map((node) => ({ ...node, ...moves.find(({ id }) => id === node.id) })));
  return (
    <Graph
      label="Steps"
      nodes={nodes}
      edges={edges}
      groups={groups}
      direction={direction}
      onMove={onMove}
      className="tall"
    />
  );
}

async function live(text: string): Promise<void> {
  await render(<Editor text={text} />);
  await expect.poll(() => document.querySelector('.nd-graph-live[data-ready]'), slow).not.toBeNull();
  await expect.poll(() => document.querySelector('.nd-graph-stage'), slow).toBeNull();
}

async function picture(text: string): Promise<void> {
  const { label: _, description: __, ...graph } = readFlowchart(text);
  await render(<GraphPicture label="Steps" {...graph} />);
}

beforeAll(async () => {
  await import('../src/live.tsx');
}, 60_000);
beforeEach(async () => {
  await page.viewport(1300, 900);
  await expect.poll(() => window.innerWidth).toBe(1300);
  setLook('paper', 'light');
});
afterEach(() => {
  document.documentElement.removeAttribute('dir');
});

const contains = (outside: DOMRect, inside: DOMRect): boolean =>
  outside.left < inside.left &&
  outside.right > inside.right &&
  outside.top < inside.top &&
  outside.bottom > inside.bottom;
const apart = (a: DOMRect, b: DOMRect): boolean =>
  a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;

describe('the groups of the live graph', () => {
  test('are behind their nodes, and a line can end at them', async () => {
    await live(shop);
    expect(document.querySelectorAll('.nd-graph-live div.nd-graph-panel')).toHaveLength(3);
    expect(document.querySelectorAll('.nd-graph-live .nd-graph-edge')).toHaveLength(8);
    for (const id of ['order', 'pay', 'card', 'check'])
      expect(contains(box('group shop'), box(id)), id).toBe(true);
    expect(contains(box('group shop'), box('group bank'))).toBe(true);
    expect(apart(box('group shop'), box('group store'))).toBe(true);
    // The inner panel is above the outer one, and the nodes are above both.
    const { left, top } = box('group bank');
    const [x, y] = [left + 6, top + 40];
    for (const id of ['group shop', 'group bank']) nodeOf(id).style.pointerEvents = 'all';
    expect(document.elementFromPoint(x, y)?.closest('.react-flow__node')).toBe(nodeOf('group bank'));
    await expectNoFaults();
  });

  test('follow a node that the user moves, also around the outer group', async () => {
    await live(shop);
    const before = [box('group shop'), box('group bank'), box('group store')];
    const { x, y } = box('check');
    const node = nodeOf('check');
    const send = (target: EventTarget, type: string, down: number): boolean =>
      target.dispatchEvent(
        new MouseEvent(type, {
          bubbles: true,
          cancelable: true,
          view: window,
          clientX: x + 40,
          clientY: y + 20 + down,
          buttons: type === 'mouseup' ? 0 : 1,
        }),
      );
    send(node, 'mousedown', 0);
    for (let step = 1; step <= 10; step++) send(window.document, 'mousemove', step * 8);
    await frame();
    await frame();
    // The panel moves during the drag, and not only at its end.
    expect(box('group bank').height).toBeGreaterThan((before[1]?.height ?? 0) + 40);
    send(window.document, 'mouseup', 80);
    await expect.poll(() => box('group shop').height).toBeGreaterThan((before[0]?.height ?? 0) + 40);
    expect(contains(box('group shop'), box('group bank'))).toBe(true);
    expect(contains(box('group bank'), box('check'))).toBe(true);
    expect(box('group store').height).toBeCloseTo(before[2]?.height ?? 0, 0);
  });

  test('do not take a click or the focus', async () => {
    const onSelectedChange = vi.fn<(ids: readonly string[]) => void>();
    const { nodes, edges, groups } = readFlowchart(shop);
    await render(
      <Graph label="Steps" nodes={nodes} edges={edges} groups={groups} onSelectedChange={onSelectedChange} />,
    );
    await expect.poll(() => document.querySelector('.nd-graph-live[data-ready]'), slow).not.toBeNull();
    const { left, top } = box('group shop');
    document.elementFromPoint(left + 6, top + 30)?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onSelectedChange.mock.calls.flat(2)).toEqual([]);
    expect(document.querySelectorAll('.react-flow__node[data-id^="group "][tabindex]')).toHaveLength(0);
  });

  test('an arrow key goes through a connection of a group to its nodes', async () => {
    await live(shop);
    nodeOf('log').focus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect
      .poll(() => (document.activeElement instanceof HTMLElement ? document.activeElement.dataset['id'] : ''))
      .toMatch(/^(card|check)$/);
  });

  test('are in the name of a node', async () => {
    await live(shop);
    await expect.element(page.getByRole('group', { name: 'Cards, store, in Bank' })).toBeInTheDocument();
  });

  test('has no links, because Enter and a click select', async () => {
    await live(shop);
    expect(document.querySelectorAll('.nd-graph-live .nd-graph-node:any-link')).toHaveLength(0);
  });

  test('the canvas of a small zoom has the panels', async () => {
    const groups = [{ id: 'g', label: 'Group' }];
    const many = Array.from({ length: 400 }, (_, index) => ({
      id: String(index),
      label: 'Task',
      group: 'g',
      position: { x: Math.floor(index / 20) * 300, y: (index % 20) * 160 },
    }));
    await render(<Graph label="Tasks" nodes={many} edges={[]} groups={groups} className="tall" />);
    await expect.poll(() => document.querySelector('.nd-graph-live[data-ready]'), slow).not.toBeNull();
    await expect.poll(() => find('.nd-graph-cover').hidden, slow).toBe(false);
    const canvas = document.querySelector<HTMLCanvasElement>('canvas.nd-graph-cover');
    const context = canvas?.getContext('2d');
    if (!canvas || !context) throw new Error('No canvas');
    const colors = (): Set<string> => {
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
      const all = new Set<string>();
      for (let index = 0; index < data.length; index += 4 * 7)
        all.add(data.slice(index, index + 4).join(' '));
      return all;
    };
    // --nd-graph-panel of Paper
    await expect.poll(() => colors().has('235 232 224 255'), slow).toBe(true);
  });
});

test.each([
  ['LR', 'ltr', 1, 0],
  ['LR', 'rtl', -1, 0],
  ['RL', 'ltr', -1, 0],
  ['TB', 'ltr', 0, 1],
  ['BT', 'ltr', 0, -1],
  ['BT', 'rtl', 0, -1],
])('the direction %s in a page %s: the lines and the arrow keys follow it', async (way, dir, dx, dy) => {
  document.documentElement.dir = dir;
  await live(`flowchart ${way}\n a[First] --> b[Second]`);
  const [a, b] = [box('a'), box('b')];
  expect([Math.sign(Math.round(b.x - a.x)), Math.sign(Math.round(b.y - a.y))]).toEqual([dx, dy]);
  const { x, y, width, height } = find('.nd-graph-live .nd-graph-edge path').getBoundingClientRect();
  // Paper: the line is in the space between the cards. Firefox adds the width of the line.
  expect(apart(new DOMRect(x + 3, y + 3, Math.max(1, width - 6), Math.max(1, height - 6)), a)).toBe(true);
  nodeOf('a').focus();
  const key = dx === 1 ? 'Right' : dx === -1 ? 'Left' : dy === 1 ? 'Down' : 'Up';
  await userEvent.keyboard(`{Arrow${key}}`);
  await expect
    .poll(() => (document.activeElement instanceof HTMLElement ? document.activeElement.dataset['id'] : ''))
    .toBe('b');
});

test.each(['LR', 'TB'])(
  'from right to left, labels and titles are in their place in the picture: %s',
  async (way) => {
    document.documentElement.dir = 'rtl';
    const text = shop.replace('LR', way).replace('|ask|', '|a label that is long and gets two lines|');
    await picture(text);
    const root = find('.nd-graph-drawing');
    const area = root.getBoundingClientRect();
    const labels = [...root.querySelectorAll('.nd-graph-label')].filter(
      (label) => label.getBoundingClientRect().width > 0,
    );
    expect(labels).toHaveLength(2);
    // The label is on its own line.
    const line = root.querySelectorAll('.nd-graph-curve > .nd-graph-line')[2]?.getBoundingClientRect();
    const label = labels
      .find(({ textContent }) => textContent.includes('two lines'))
      ?.getBoundingClientRect();
    expect(line && label && !apart(line, label)).toBe(true);
    for (const part of labels) expect(contains(area, part.getBoundingClientRect())).toBe(true);
    const panels = [...root.querySelectorAll('.nd-graph-panel')].map((panel) =>
      panel.getBoundingClientRect(),
    );
    for (const title of root.querySelectorAll('.nd-graph-title'))
      expect(
        panels.some((panel) => contains(panel, title.getBoundingClientRect())),
        title.textContent,
      ).toBe(true);
  },
);

describe.each(['paper', 'transit'])('%s', (look) => {
  beforeEach(() => setLook(look, 'light'));

  const names = `
    A[The first station with a very long name that needs many lines] --> B[Two<br/>lines]
    A --> C[Donaudampfschifffahrtsgesellschaftskapitän]
    B --> D[Three<br/>short<br/>lines]
    C -->|a label that is also quite long and gets lines| D
    C --> E{{WWW MMM Checks THE STOCK of the warehouse}}
    A --> F[(ok)]
    F --> E`;

  test.each(['LR', 'TB', 'BT'])('names show complete and do not touch each other: %s', async (way) => {
    for (const show of [picture, live]) {
      await show(`flowchart ${way}${names}`);
      const root = find(show === live ? '.nd-graph-live' : '.nd-graph-picture');
      const lines = [...root.querySelectorAll<HTMLElement>('.nd-graph-name > span')];
      expect(lines.length).toBeGreaterThan(10);
      for (const line of lines)
        expect(line.scrollWidth, line.textContent).toBeLessThanOrEqual(line.clientWidth);
      const places = [...root.querySelectorAll('.nd-graph-name')].map((name) => name.getBoundingClientRect());
      expect(places).toHaveLength(6);
      for (const [index, place] of places.entries())
        for (const other of places.slice(index + 1)) expect(apart(place, other)).toBe(true);
    }
  });

  test.each([
    ['LR', 'A --> B; B -->|yes| C; B -->|no| D; C --> E; D --> E'],
    ['LR', 'B -->|one| C; B -->|two| D; B -->|three| E; B -->|four| F'],
    ['TB', 'C -->|one| B; D -->|two| B; E -->|three| B'],
    ['TB', 'A -->|one| B; A -->|two| B; A -->|three| B'],
  ])('each label is visible: %s %s', async (way, text) => {
    for (const show of [picture, live]) {
      await show(`flowchart ${way}\n ${text}`);
      const root = find(show === live ? '.nd-graph-live' : '.nd-graph-picture');
      const labels = [...root.querySelectorAll('.nd-graph-label')]
        .map((label) => label.getBoundingClientRect())
        .filter(({ width }) => width > 0);
      expect(labels).toHaveLength(text.split('|').length / 2 - 0.5);
      for (const [index, label] of labels.entries())
        for (const other of labels.slice(index + 1)) expect(apart(label, other)).toBe(true);
    }
  });

  test('labels do not come together if the user moved the nodes', async () => {
    const nodes = [at('B', 0, 60), at('C', 300, 0), at('D', 300, 110), at('E', 300, 220)];
    const edges = ['C', 'D', 'E'].map((to) => ({ from: 'B', to, label: `to ${to}` }));
    await render(<Graph label="Steps" nodes={nodes} edges={edges} />);
    await expect.poll(() => document.querySelector('.nd-graph-live[data-ready]'), slow).not.toBeNull();
    await expect.poll(() => document.querySelector('.nd-graph-stage'), slow).toBeNull();
    const labels = [...document.querySelectorAll('.nd-graph-live .nd-graph-label')].map((label) =>
      label.getBoundingClientRect(),
    );
    expect(labels).toHaveLength(3);
    for (const [index, label] of labels.entries())
      for (const other of labels.slice(index + 1)) expect(apart(label, other)).toBe(true);
  });

  test('the estimated width of a text is never less than the real one', () => {
    const font = getComputedStyle(document.documentElement).getPropertyValue('--nd-font');
    const context = document.createElement('canvas').getContext('2d');
    if (!context) throw new Error('No canvas');
    const texts = [
      'Checks the stock of the warehouse',
      'The quick brown fox jumps over the lazy dog',
      'THE STOCK OF THE WAREHOUSE',
      'mmmm wwww MMMM WWWW @@@ %%%',
      '0123456789 (4,711.50) - a/b_c',
      'Größe, Überprüfung, façade, señor, œuvre',
      'Проверка заказа на складе',
      'Έλεγχος της παραγγελίας',
      '注文を確認する, 确认订单',
      'illicit lil jiffy ffi fft',
    ];
    for (const text of texts)
      for (const [size, bold] of [
        [13, true],
        [labelLetter, false],
        [labelLetter, true],
      ] as const) {
        context.font = `${bold ? '650' : '400'} ${String(size)}px ${font}`;
        const real = context.measureText(text).width;
        expect(textWidth(text, size, bold), `${text} ${String(size)}`).toBeGreaterThanOrEqual(real);
        // And not much more, because then the nodes get too large.
        expect(textWidth(text, size, bold), text).toBeLessThan(real * 1.45);
      }
  });

  test('a link in the picture can have the focus, and a screen reader finds it', async () => {
    await picture(shop);
    const link = page.getByRole('link', { name: 'Home' });
    await expect.element(link).toHaveAttribute('href', 'https://example.org/shop');
    // Safari goes to a link with the Tab key only if the user wants it.
    find('.nd-graph-picture a').focus();
    await expect.element(link).toHaveFocus();
    await expectNoFaults();
    setLook(look, 'dark');
    await expectNoFaults();
  });
});
