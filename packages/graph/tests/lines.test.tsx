import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { GraphPicture, type GraphEdge, type GraphNode } from '../src/index.ts';
import { layoutGraph } from '../src/layout.ts';
import { inside, pointsOf, type Area, type Point } from './lines.ts';

/** The lines, the labels and the limits of a picture, for one form. */
function picture(nodes: readonly GraphNode[], edges: readonly GraphEdge[], form: string, down = false) {
  const html = renderToStaticMarkup(
    <GraphPicture label="Steps" nodes={nodes} edges={edges} direction={down ? 'down' : 'right'} />,
  );
  const [x = 0, y = 0, width = 0, height = 0] = (/viewBox="([^"]+)"/.exec(html)?.[1] ?? '')
    .split(' ')
    .map(Number);
  const parts = [
    ...html.matchAll(new RegExp(`<g class="nd-graph-${form}"><path[^>]* d="([^"]+)"(.*?)</g>`, 'g')),
  ];
  return {
    area: { x, y, width, height },
    lines: parts.map(([, d = '']) => pointsOf(d)),
    labels: parts.flatMap(([, , rest = '']) => {
      const label = /<text[^>]* x="([-\d.]+)" y="([-\d.]+)"/.exec(rest);
      return label ? [[Number(label[1]), Number(label[2])] as const] : [];
    }),
  };
}

const areaOf = ({ position, size }: GraphNode): Area => ({
  ...position,
  ...(size ?? { width: 142, height: 56 }),
});
const at = (id: string, x: number, y: number): GraphNode => ({ id, label: id, position: { x, y } });

describe.each(['curve', 'metro'])('%s', (form) => {
  describe.each([false, true])('down: %s', (down) => {
    test('a connection to the same node goes around its card', () => {
      const node = at('a', 0, 0);
      const { lines, area, labels } = picture([node], [{ from: 'a', to: 'a', label: 'again' }], form, down);
      const [line = []] = lines;
      // In Transit the line starts in the station, so only the part outside of the card counts there.
      const outside = line.filter((point) => inside([point], areaOf(node)).length === 0);
      expect(outside.length).toBeGreaterThan(line.length / 3);
      expect(inside(labels, areaOf(node))).toEqual([]);
      if (form === 'curve') expect(inside(line, areaOf(node))).toEqual([]);
      expect(inside(line, area)).toHaveLength(line.length);
    });

    test('a way back in a layout does not cross a different node', () => {
      const items = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, label: id }));
      const ways = [
        { from: 'a', to: 'b' },
        { from: 'b', to: 'c' },
        { from: 'b', to: 'e' },
        { from: 'c', to: 'd' },
        { from: 'd', to: 'a', label: 'again' },
        { from: 'c', to: 'b' },
      ];
      const { nodes, edges } = layoutGraph(items, ways, { direction: down ? 'down' : 'right' });
      expect(edges[4]?.via?.length).toBeGreaterThan(1);
      const { lines, area } = picture(nodes, edges, form, down);
      // A line without a label comes first in the picture.
      const order = edges.toSorted((a, b) => Number('label' in a) - Number('label' in b));
      for (const [index, line] of lines.entries()) {
        const edge = order[index];
        for (const node of nodes) {
          const own = node.id === edge?.from || node.id === edge?.to;
          if (own && form === 'metro') continue;
          expect(
            inside(line, areaOf(node)),
            `${String(edge?.from)} ${String(edge?.to)} in ${node.id}`,
          ).toEqual([]);
        }
        expect(inside(line, area)).toHaveLength(line.length);
      }
    });

    test('a way back without points goes between or below the rows', () => {
      const nodes = down
        ? [at('a', 0, 0), at('b', 0, 104), at('c', 0, 208)]
        : [at('a', 0, 0), at('b', 178, 0), at('c', 356, 0)];
      const { lines, area } = picture(nodes, [{ from: 'c', to: 'a' }], form, down);
      const [line = []] = lines;
      expect(inside(line, areaOf(nodes[1] ?? at('b', 0, 0)))).toEqual([]);
      expect(inside(line, area)).toHaveLength(line.length);
    });

    test('two edges between the same nodes have space between them', () => {
      const nodes = down ? [at('a', 0, 0), at('b', 0, 160)] : [at('a', 0, 0), at('b', 250, 0)];
      const turned = down ? [at('b', 0, 0), at('a', 0, 160)] : [at('b', 0, 0), at('a', 250, 0)];
      const ways = [
        { id: '1', from: 'a', to: 'b', label: 'one' },
        { id: '2', from: 'a', to: 'b', label: 'two' },
        { id: '3', from: 'a', to: 'b', label: 'three' },
      ];
      for (const { lines, labels } of [
        picture(nodes, ways, form, down),
        // The same for a way back.
        picture(turned, ways, form, down),
      ]) {
        const across = labels.map((label) => label[down ? 0 : 1]).toSorted((a, b) => a - b);
        for (const [index, value] of across.slice(1).entries())
          expect(value - (across[index] ?? 0)).toBeGreaterThanOrEqual(15);
        expect(new Set(lines.map((line) => JSON.stringify(line))).size).toBe(3);
      }
    });

    test('two edges do not touch between their nodes, also with a bend', () => {
      for (const across of [0, 50, 160]) {
        const nodes = down ? [at('a', 0, 0), at('b', across, 180)] : [at('a', 0, 0), at('b', 300, across)];
        const ways = ['1', '2'].map((id) => ({ id, from: 'a', to: 'b' }));
        const [first = [], second = []] = picture(nodes, ways, form, down).lines;
        const forward = down ? 1 : 0;
        const [low = 0, high = 0] = [first[0]?.[forward], first.at(-1)?.[forward]];
        const middle = (line: readonly Point[]): Point[] =>
          line.filter(
            (point) =>
              point[forward] > low + (high - low) * 0.45 && point[forward] < low + (high - low) * 0.55,
          );
        const space = Math.min(
          ...middle(first).flatMap(([x, y]) => middle(second).map(([a, b]) => Math.hypot(x - a, y - b))),
        );
        // A line of Transit is 7 pixels wide. A curve has 2.
        expect(space, String(across)).toBeGreaterThan(form === 'metro' ? 9 : 4);
      }
    });
  });
});
