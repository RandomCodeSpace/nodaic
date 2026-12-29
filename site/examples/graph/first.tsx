import { Graph } from '@nodaic/graph';
import type { ReactElement } from 'react';

const nodes = [
  { id: 'test', label: 'Test', detail: 'Passed', tone: 'success', position: { x: 0, y: 44 } },
  { id: 'pack', label: 'Pack', detail: 'Runs now', tone: 'info', position: { x: 178, y: 0 } },
  { id: 'docs', label: 'Write docs', detail: '2 faults', tone: 'danger', position: { x: 178, y: 88 } },
  { id: 'ship', label: 'Ship', detail: 'Waits', tone: 'neutral', position: { x: 356, y: 44 } },
] as const;

const edges = [
  { from: 'test', to: 'pack', tone: 'info' },
  { from: 'test', to: 'docs', tone: 'danger' },
  { from: 'pack', to: 'ship', open: true },
  { from: 'docs', to: 'ship', open: true },
] as const;

export default function First(): ReactElement {
  return <Graph label="Release" nodes={nodes} edges={edges} defaultSelected={['pack']} />;
}
