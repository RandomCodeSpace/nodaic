// An application in JavaScript, or data from a server, can have values and ids that the types do not permit.
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { Graph, GraphPicture, type GraphEdge, type GraphNode } from '../src/index.ts';
import { layoutGraph } from '../src/layout.ts';

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the test needs a wrong value
const wrong = 'constructor' as never;
const nodes: GraphNode[] = [
  { id: 'a', label: 'A', position: { x: 0, y: 0 } },
  { id: 'b', label: 'B', position: { x: 200, y: 0 } },
];
const edges: GraphEdge[] = [{ from: 'a', to: 'b' }];
const draw = (node: Partial<GraphNode>, edge: Partial<GraphEdge>): string =>
  renderToStaticMarkup(
    <GraphPicture
      label="x"
      nodes={nodes.map((item) => ({ ...item, ...node }))}
      edges={edges.map((item) => ({ ...item, ...edge }))}
    />,
  );

test.each<[string, Partial<GraphNode>, Partial<GraphEdge>]>([
  ['tone', { tone: wrong }, { tone: wrong }],
  ['kind', { kind: wrong }, {}],
  ['line', {}, { line: wrong }],
  ['arrow', {}, { arrow: wrong }],
  ['group', { group: 'nothing' }, {}],
])('a wrong %s gives the normal look', (_, node, edge) => {
  expect(draw(node, edge)).toBe(draw({}, {}));
});

test('a wrong head gives a normal arrow, and a wrong direction goes to the right', () => {
  expect(draw({}, { arrow: 'end', head: wrong })).toBe(draw({}, { arrow: 'end' }));
  const picture = (direction?: never): string =>
    renderToStaticMarkup(<GraphPicture label="x" nodes={nodes} edges={edges} direction={direction} />);
  expect(picture(wrong)).toBe(picture());
  expect(layoutGraph(nodes, edges, { direction: wrong })).toEqual(layoutGraph(nodes, edges));
});

describe('an id that is not there', () => {
  test('in an edge, a selection or a group has no effect', () => {
    const more = [...edges, { from: 'a', to: 'nothing' }, { from: 'nothing', to: 'b', id: 'x' }];
    const groups = [{ id: 'g', label: 'G', parent: 'nothing' }];
    const html = (list: GraphEdge[], selected: string[]): string =>
      renderToStaticMarkup(
        <GraphPicture label="x" nodes={nodes} edges={list} groups={groups} selected={selected} />,
      );
    expect(html(more, ['nothing'])).toBe(html(edges, []));
    expect(renderToString(<Graph label="x" nodes={nodes} edges={more} selected={['nothing']} />)).toContain(
      'B',
    );
    expect(layoutGraph(nodes, more).nodes).toEqual(layoutGraph(nodes, edges).nodes);
  });

  test('or that is there two times does not stop the graph', () => {
    const twice = [...nodes, { id: 'a', label: 'Again', position: { x: 400, y: 0 } }];
    expect(renderToString(<Graph label="x" nodes={twice} edges={edges} />)).toContain('Again');
  });
});
