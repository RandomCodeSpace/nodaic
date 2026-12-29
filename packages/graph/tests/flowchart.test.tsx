import { expect, test } from 'vitest';
import { readFlowchart } from '../src/mermaid/index.ts';

test('reads the nodes, the connections, the direction and the title', () => {
  const { nodes, edges, direction, label } = readFlowchart(
    'flowchart LR\n accTitle: Steps\n A[First] -->|run| B[Last]\n B <--> C\n C --- A',
  );
  expect(label).toBe('Steps');
  expect(direction).toBe('right');
  expect(nodes.map(({ id, label: name }) => [id, name])).toEqual([
    ['A', 'First'],
    ['B', 'Last'],
    ['C', 'C'],
  ]);
  expect(edges.map(({ from, to, label: name, arrow }) => [from, to, name, arrow])).toEqual([
    ['A', 'B', 'run', 'end'],
    ['B', 'C', undefined, 'both'],
    ['C', 'A', undefined, undefined],
  ]);
});

test('says what is wrong', () => {
  expect(() => readFlowchart('sequenceDiagram\n A->>B: hello')).toThrow('Use a Mermaid flowchart');
  expect(() => readFlowchart('flowchart LR\n A[ --> B')).toThrow(/line 2/);
});
