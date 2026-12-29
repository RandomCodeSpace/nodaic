import { Graph, type GraphEdge, type GraphNode } from '@nodaic/graph';
import type { ReactElement } from 'react';

const rows = 80;
const tones = ['success', 'success', 'success', 'info', 'danger', 'neutral'] as const;

const nodes: GraphNode[] = Array.from({ length: 5000 }, (_, index) => {
  const tone = tones[(index * 7) % tones.length] ?? 'neutral';
  return {
    id: String(index),
    label: `Task ${String(index + 1)}`,
    detail: { success: 'Passed', info: 'Runs now', danger: 'Failed', neutral: 'Waits' }[tone],
    tone,
    position: { x: Math.floor(index / rows) * 200, y: (index % rows) * 88 },
  };
});

const edges: GraphEdge[] = nodes.slice(rows).flatMap((node, index) => {
  const from = { from: String(index), to: node.id, tone: node.tone };
  const beside = index % 3 === 0 && (index + 1) % rows !== 0;
  return beside ? [from, { ...from, from: String(index + 1) }] : [from];
});

export default function Large(): ReactElement {
  return <Graph label="5,000 tasks" nodes={nodes} edges={edges} minimap />;
}
