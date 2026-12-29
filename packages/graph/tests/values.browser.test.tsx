import '../src/styles.css';
import './tall.css';
import { beforeEach, afterEach, describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { outside, word } from '../../chat/tests/outside.ts';
import { expectNoFaults, setLook } from '../../ui/tests/setup.ts';
import {
  Graph,
  GraphPicture,
  type GraphDirection,
  type GraphEdge,
  type GraphKind,
  type GraphNode,
} from '../src/index.ts';
import { layoutGraph } from '../src/layout.ts';
import { Mermaid, MermaidPicture } from '../src/mermaid/index.ts';
import { ready } from './parts.tsx';

vi.setConfig({ testTimeout: 30_000 });

const tones = [undefined, 'neutral', 'info', 'success', 'warning', 'attention', 'danger'] as const;
const kinds = [
  undefined,
  'decision',
  'store',
  'terminal',
  'circle',
  'double-circle',
  'document',
  'data',
  'subroutine',
  'preparation',
  'manual',
] as const satisfies readonly (GraphKind | undefined)[];
const directions = ['right', 'left', 'down', 'up'] as const satisfies readonly GraphDirection[];

/** Each kind with each tone. */
const nodes: GraphNode[] = kinds.flatMap((kind, x) =>
  tones.map((tone, y) => ({
    id: `${String(kind)} ${String(tone)}`,
    label: `${kind ?? 'Step'} ${String(y)}`,
    detail: tone,
    kind,
    tone,
    position: { x: x * 200, y: y * 120 },
  })),
);
/** Each line with each arrow, head and tone. */
const edges: GraphEdge[] = [];
for (const line of [undefined, 'dotted', 'thick'] as const)
  for (const arrow of [undefined, 'end', 'both'] as const)
    for (const head of [undefined, 'cross', 'circle'] as const)
      for (const tone of tones) {
        const at = edges.length;
        const [from, to] = [nodes[at % 60]?.id ?? '', nodes[(at % 60) + 6]?.id ?? ''];
        edges.push({
          id: String(at),
          from,
          to,
          line,
          arrow,
          head,
          tone,
          open: tone === 'neutral',
          label: 'text',
        });
      }

const inside = (outer: DOMRect, inner: DOMRect): boolean =>
  inner.left >= outer.left - 1 &&
  inner.right <= outer.right + 1 &&
  inner.top >= outer.top - 1 &&
  inner.bottom <= outer.bottom + 1;

describe.each([
  ['paper', 'light'],
  ['transit', 'dark'],
])('%s %s', (look, scheme) => {
  beforeEach(async () => {
    await page.viewport(1200, 900);
    setLook(look, scheme);
  });
  afterEach(() => document.documentElement.removeAttribute('dir'));

  test('each kind, tone, line, arrow and head is drawn without an accessibility fault', async () => {
    const screen = await render(
      <>
        <GraphPicture label="Picture" nodes={nodes} edges={edges} selected={[nodes[0]?.id ?? '']} />
        <Graph label="Graph" className="tall" nodes={nodes} edges={edges} />
      </>,
    );
    await ready(screen.container);
    const picture = screen.container.querySelector('.nd-graph-picture');
    expect(picture?.querySelectorAll('.nd-graph-node')).toHaveLength(77);
    expect(picture?.querySelectorAll('.nd-graph-edge')).toHaveLength(189);
    // An invisible line or mark would be a value without a design.
    for (const line of picture?.querySelectorAll<SVGElement>('.nd-graph-line') ?? []) {
      const { stroke, strokeWidth } = getComputedStyle(line);
      expect(stroke).toMatch(/^(rgb|color|oklch)/);
      expect(parseFloat(strokeWidth)).toBeGreaterThan(1);
    }
    for (const mark of picture?.querySelectorAll('.nd-graph-mark') ?? [])
      expect(mark.getBoundingClientRect().width).toBeGreaterThan(6);
    await expectNoFaults();
  });

  test.each(directions)('the direction %s is drawn without an accessibility fault', async (direction) => {
    const groups = [{ id: 'g', label: 'Group' }] as const;
    const graph = layoutGraph(
      [
        { id: 'a', label: 'A', group: 'g' },
        { id: 'b', label: 'B', group: 'g' },
        { id: 'c', label: 'C' },
      ],
      [
        { from: 'a', to: 'b', label: 'x' },
        { from: 'g', to: 'c' },
      ],
      { direction, groups },
    );
    const screen = await render(
      <>
        <GraphPicture label="Picture" {...graph} direction={direction} />
        <Graph label="Graph" {...graph} direction={direction} />
      </>,
    );
    await ready(screen.container);
    await expectNoFaults();
  });

  test.each([
    ['no text', '', 3, 'ltr'],
    ['a word with 200 letters', word, 4, 'ltr'],
    ['a word with 200 letters from right to left', word, 4, 'rtl'],
    ['50 entries', 'A step with a normal name', 50, 'ltr'],
    ['nothing', 'A', 0, 'ltr'],
  ])('%s stays in the box', async (_, text, count, dir) => {
    document.documentElement.dir = dir;
    const items = Array.from({ length: count }, (__, at) => ({
      id: String(at),
      label: text,
      detail: text,
      group: at % 2 === 0 ? 'g' : undefined,
    }));
    const lines = items
      .slice(1)
      .map(({ id }, at) => ({ from: String(Math.floor(at / 2)), to: id, label: text }));
    const groups = [{ id: 'g', label: text }];
    for (const direction of ['right', 'down'] as const) {
      const graph = layoutGraph(items, lines, { direction, groups });
      const screen = await render(
        <div className="tall">
          <GraphPicture label="Picture" {...graph} direction={direction} />
          <Graph label="Graph" {...graph} direction={direction} />
        </div>,
      );
      await ready(screen.container);
      expect(outside(screen.container)).toEqual([]);
      const picture = screen.container.querySelector('.nd-graph-drawing');
      if (!picture) throw new Error('No picture');
      const frame = picture.getBoundingClientRect();
      for (const part of picture.querySelectorAll(
        '.nd-graph-label, .nd-graph-title, .nd-graph-panel, .nd-graph-node',
      )) {
        const box = part.getBoundingClientRect();
        if (box.width > 0) expect(inside(frame, box), part.getAttribute('class') ?? '').toBe(true);
      }
      for (const item of picture.querySelectorAll('.nd-graph-item')) {
        const box = item.querySelector('.nd-graph-node')?.getBoundingClientRect() ?? new DOMRect();
        for (const line of item.querySelectorAll('.nd-graph-name, .nd-graph-detail')) {
          const { left, right, width } = line.getBoundingClientRect();
          if (width > 0) expect([left >= box.left - 1, right <= box.right + 1]).toEqual([true, true]);
        }
      }
      await screen.unmount();
    }
  });

  test('a diagram with a long word stays in the box', async () => {
    const screen = await render(
      <div className="tall">
        <MermaidPicture label="One" text={`sequenceDiagram\n A->>B: ${word}`} />
        <Mermaid label="Two" text={`This is no diagram ${word}`} />
      </div>,
    );
    expect(outside(screen.container)).toEqual([]);
  });

  test('own content of a node cannot cover or move a neighbour', async () => {
    const pair = [
      { id: 'a', label: 'A', size: { width: 160, height: 80 }, position: { x: 0, y: 0 } },
      { id: 'b', label: 'B', position: { x: 220, y: 12 } },
    ] as const;
    const screen = await render(
      <Graph
        label="Graph"
        nodes={pair}
        edges={[{ from: 'a', to: 'b', label: 'x' }]}
        renderNode={({ id }) => id === 'a' && <div className="wild">Large</div>}
      />,
    );
    await ready(screen.container);
    const other = screen.container.querySelector('.react-flow__node[data-id="b"]');
    const { x = 0, y = 0, width = 0, height = 0 } = other?.getBoundingClientRect() ?? {};
    expect([Math.round(width), Math.round(height)]).toEqual([142, 56]);
    const top = document.elementFromPoint(x + width / 2, y + height / 2);
    expect(other?.contains(top)).toBe(true);
    // The content is there, but only in its own box.
    const wild = screen.container.querySelector('.wild');
    const own = wild?.closest('.nd-graph-node')?.getBoundingClientRect() ?? new DOMRect();
    expect(document.elementFromPoint(own.x + 20, own.y + 20)).toBe(wild);
    expect(document.elementFromPoint(own.right + 12, own.bottom + 12)).not.toBe(wild);
  });
});
