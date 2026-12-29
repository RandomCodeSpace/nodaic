import { Graph, type GraphGroup, type GraphItem } from '@nodaic/graph';
import { layoutGraph } from '@nodaic/graph/layout';
import { useState, type ReactElement } from 'react';

const items: GraphItem[] = [
  { id: 'order', label: 'Order', kind: 'terminal' },
  { id: 'check', label: 'In stock?', kind: 'decision', group: 'store' },
  { id: 'pack', label: 'Pack', group: 'store' },
  { id: 'bill', label: 'Bill', kind: 'document', group: 'office' },
  { id: 'book', label: 'Book', kind: 'store', group: 'office' },
];

const groups: GraphGroup[] = [
  { id: 'store', label: 'Store' },
  { id: 'office', label: 'Office' },
];

const edges = [
  { from: 'order', to: 'check', arrow: 'end' as const },
  { from: 'check', to: 'pack', arrow: 'end' as const, label: 'yes' },
  { from: 'order', to: 'office', arrow: 'end' as const, line: 'dotted' as const },
  { from: 'bill', to: 'book', arrow: 'end' as const },
];

const first = layoutGraph(items, edges, { groups });

export default function Groups(): ReactElement {
  const [nodes, setNodes] = useState(first.nodes);
  return (
    <Graph
      label="The way of an order through two departments"
      nodes={nodes}
      edges={first.edges}
      groups={groups}
      onMove={(moves) => {
        const places = new Map(moves.map(({ id, position }) => [id, position]));
        setNodes((old) => old.map((node) => ({ ...node, position: places.get(node.id) ?? node.position })));
      }}
    />
  );
}
