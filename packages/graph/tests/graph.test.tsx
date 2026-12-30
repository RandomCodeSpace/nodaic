import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { StrictMode } from 'react';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { linksOf } from '../src/data.ts';
import { boundsOf, edgeInPicture, fitView, type Way } from '../src/geometry.ts';
import { Graph, GraphPicture, GraphTranslation, type GraphEdge, type GraphNode } from '../src/index.ts';
import { layoutGraph } from '../src/layout.ts';

const box = (x: number, y: number) => ({ x, y, width: 142, height: 56 });
const nodes: readonly GraphNode[] = [
  { id: 'a', label: 'Fetch', detail: '4 s', tone: 'success', position: { x: 0, y: 0 } },
  { id: 'b', label: 'Build', detail: 'Waits', tone: 'neutral', position: { x: 178, y: 92 } },
];
const edges: readonly GraphEdge[] = [{ from: 'a', to: 'b', open: true, label: 'later' }];

const edgeShapes = (...edge: Parameters<typeof edgeInPicture>) => edgeInPicture(...edge).shapes;

describe('the lines', () => {
  test('have the forms of the design', () => {
    const { curve, metro } = edgeShapes('right', box(0, 0), box(178, 92));
    expect(curve.line).toBe('M142 28C160 28 160 120 178 120');
    // From station to station: flat, 45 degrees, and flat again.
    expect(metro.line).toBe('M71 28L127 28L219 120L249 120');
    expect(edgeShapes('right', box(0, 0), box(178, 0)).metro.line).toBe('M71 28L249 28');
  });

  test('have a vertical part if the way across is longer than the way forward', () => {
    expect(edgeShapes('right', box(0, 0), box(178, 200)).metro.line).toBe(
      'M71 28L101 28L219 146L219 228L249 228',
    );
  });

  test('are the same picture from right to left', () => {
    const right = edgeShapes('right', box(0, 0), box(178, 92));
    const left = edgeShapes('left', box(-142, 0), box(-320, 92));
    const turned = right.curve.line.replaceAll(/(\d+) (\d+)/g, (_, x: string, y: string) => `-${x} ${y}`);
    expect(left.curve.line).toBe(turned);
  });

  test('go from the bottom to the top in a graph that goes down', () => {
    const { curve, metro } = edgeShapes('down', box(0, 0), box(0, 104));
    expect(curve.line).toBe('M71 56C71 80 71 80 71 104');
    expect(metro.line).toBe('M13 28L13 132');
  });

  test('have only parts of 45 and 90 degrees, also around other nodes', () => {
    const via = [
      { x: 160, y: 10 },
      { x: 175, y: 60 },
      { x: 400, y: 60 },
    ];
    const { line } = edgeShapes('right', box(0, 0), box(420, 92), { via }).metro;
    const points = [...line.matchAll(/([\d.]+) ([\d.]+)/g)].map(
      ([, x, y]) => [Number(x), Number(y)] as const,
    );
    for (const [index, [x, y]] of points.entries()) {
      const [left, top] = points[index - 1] ?? [x, y];
      const [dx, dy] = [x - left, Math.abs(y - top)];
      expect(dx).toBeGreaterThanOrEqual(0);
      expect(dx === 0 || dy === 0 || dx === dy, line).toBe(true);
    }
  });

  test('can go back', () => {
    const { curve, metro } = edgeShapes('right', box(178, 0), box(0, 0));
    expect(curve.line).not.toContain('NaN');
    // Below the two cards, which end at 56.
    expect(metro.line).toContain(' 72');
  });

  test('ignore points that are not between the two nodes any more', () => {
    const via = [{ x: 200, y: 300 }];
    expect(edgeShapes('right', box(0, 0), box(178, 92), { via })).toEqual(
      edgeShapes('right', box(0, 0), box(178, 92)),
    );
    expect(edgeShapes('right', box(0, 0), box(400, 92), { via }).curve.line).toContain('200 300');
  });
});

const lineOf = (way: Way): string => edgeShapes('right', box(0, 0), box(178, 0), way).metro.line;

test('a dotted line of the metro map ends at the back of its arrow, so no piece of it shows behind it', () => {
  expect(lineOf({ arrow: 'end' })).toBe('M71 28L249 28');
  // The arrow is from 218 to 234, and the station starts at 236.
  expect(lineOf({ arrow: 'end', line: 'dotted' })).toBe('M71 28L218 28');
  expect(lineOf({ arrow: 'both', line: 'dotted' })).toBe('M102 28L218 28');
});

test('the first view shows the complete graph, and is not too small to read', () => {
  // A little too large is still complete.
  expect(fitView(boundsOf([box(0, 0)]), { width: 118, height: 500 }, false, 0.7).k).toBeCloseTo(0.62);
  const bounds = boundsOf([box(0, 0), box(858, 0)]);
  expect(fitView(bounds, { width: 2000, height: 500 }, false, 0.7).k).toBe(1);
  expect(fitView(bounds, { width: 200, height: 500 }, false, 0.7)).toMatchObject({ k: 0.7, x: 24 * 0.7 });
  expect(fitView(bounds, { width: 200, height: 500 }, false, 0).k).toBeCloseTo(200 / 1048);
  expect(boundsOf([])).toMatchObject({ width: 48, height: 48 });
});

test('each edge gets an id, and an edge to nothing is left out', () => {
  const { links } = linksOf(nodes, [
    ...edges,
    { from: 'a', to: 'b' },
    { from: 'a', to: 'nothing' },
    { id: 'own', from: 'b', to: 'a' },
  ]);
  expect(links.map(({ id }) => id)).toEqual(['a b', 'a b+', 'own']);
});

describe('layoutGraph', () => {
  const items = ['a', 'b', 'c', 'd'].map((id) => ({ id, label: id, extra: 1 }));
  const lines = [
    { from: 'a', to: 'b' },
    { from: 'b', to: 'c' },
    { from: 'c', to: 'd' },
    { from: 'a', to: 'd', label: 'direct' },
  ];

  test('puts each node after the ones before it, and keeps its fields', () => {
    const { nodes: placed } = layoutGraph(items, lines);
    const across = placed.map(({ position }) => position.x);
    expect(across).toEqual(across.toSorted((a, b) => a - b));
    expect(new Set(across).size).toBe(4);
    expect(placed[0]?.extra).toBe(1);
    const down = layoutGraph(items, lines, { direction: 'down' }).nodes.map(({ position }) => position.y);
    expect(down).toEqual(down.toSorted((a, b) => a - b));
  });

  test('leads a long edge around the nodes', () => {
    const { nodes: placed, edges: ways } = layoutGraph(items, lines);
    const long = ways.at(-1);
    expect(long).toMatchObject({ from: 'a', to: 'd', label: 'direct' });
    expect(long?.via?.length).toBeGreaterThan(1);
    for (const { x, y } of long?.via ?? [])
      expect(
        placed.some(
          ({ position }) => x > position.x && x < position.x + 142 && y > position.y && y < position.y + 56,
        ),
      ).toBe(false);
    expect(ways[0]).not.toHaveProperty('via');
  });

  test('accepts an edge back and an empty graph', () => {
    expect(layoutGraph(items, [...lines, { from: 'd', to: 'a' }]).nodes).toHaveLength(4);
    expect(layoutGraph([], [])).toEqual({ nodes: [], edges: [] });
  });
});

describe('the server HTML', () => {
  const picture = <GraphPicture label="Steps" nodes={nodes} edges={edges} selected={['b']} />;
  const graph = <Graph label="Steps" nodes={nodes} edges={edges} onMove={() => undefined} minimap />;

  test.each([
    ['GraphPicture', picture],
    ['Graph', graph],
  ])('of %s obeys a strict content policy', (_, part) => {
    const html = renderToString(<StrictMode>{part}</StrictMode>);
    expect(html).not.toMatch(/\sstyle=/);
    expect(html).not.toMatch(/<(style|script)\b/);
    expect(html).not.toMatch(/\son[a-z]+=/);
    expect(html).toContain('aria-label="Steps"');
  });

  test('has both forms of a line, so that the look can select one', () => {
    const html = renderToStaticMarkup(picture);
    expect(html).toMatch(/<g class="nd-graph-curve nd"><path/);
    expect(html).toMatch(/<g class="nd-graph-metro nd"><path/);
  });

  test('has the connections as text', () => {
    const html = renderToStaticMarkup(picture);
    expect(html).toContain('Goes to Build (later, not used yet).');
    expect(html).toContain('Build, Waits, selected');
  });

  test('has no picture of a large graph', () => {
    const many = Array.from({ length: 5000 }, (_, index) => ({
      id: String(index),
      label: 'Task',
      position: { x: 0, y: index * 80 },
    }));
    const html = renderToString(<Graph label="Tasks" nodes={many} edges={[]} />);
    expect(html.length).toBeLessThan(1000);
  });

  test('can have own content and a different language', () => {
    const html = renderToString(
      <GraphTranslation words={{ goesTo: (names) => `Weiter zu ${names}.` }}>
        <Graph
          label="Schritte"
          nodes={nodes}
          edges={edges}
          renderNode={(node) => node.id === 'a' && <b>Own</b>}
        />
      </GraphTranslation>,
    );
    expect(html).toContain('<b>Own</b>');
    // `false` is no content, so the other node keeps its label.
    expect(html).toMatch(/nd-graph-name[^>]*><span>Build/);
    expect(html.match(/data-own/g)).toHaveLength(1);
    expect(html).toContain('Weiter zu Build');
  });
});

const source = join(import.meta.dirname, '../src');

test('the public types do not name React Flow', () => {
  for (const file of ['index.ts', 'types.ts', 'graph.tsx', 'picture.tsx', 'translation.tsx', 'layout.ts'])
    expect(readFileSync(join(source, file), 'utf8'), file).not.toMatch(/xyflow/);
});

test('each variable that the styles read has a value in both looks', () => {
  const css = readFileSync(join(source, 'styles.css'), 'utf8');
  const ui = join(import.meta.dirname, '../../ui/src');
  const base = ['base', 'fade', 'tone']
    .map((name) => readFileSync(join(ui, 'styles', `${name}.css`), 'utf8'))
    .join('');
  for (const look of ['paper', 'transit']) {
    const all = css + base + readFileSync(join(ui, 'looks', `${look}.css`), 'utf8');
    const known = new Set([...all.matchAll(/(--nd-[\w-]+):/g)].map(([, name]) => name));
    const read = [...css.matchAll(/var\((--nd-[\w-]+)\)/g)].map(([, name]) => name);
    expect(read.filter((name) => !known.has(name))).toEqual([]);
  }
});

test('the styles do not name a look, and the texts are in the words', () => {
  expect(readFileSync(join(source, 'styles.css'), 'utf8')).not.toMatch(/'paper'|'transit'/);
  for (const file of readdirSync(source).filter((name) => name.endsWith('.tsx')))
    expect(readFileSync(join(source, file), 'utf8'), file).not.toMatch(
      /(?:aria-label|title|placeholder)="[A-Z][^"]*"|>\s*[A-Z][a-z]+[^<>{}]*<\//,
    );
});
