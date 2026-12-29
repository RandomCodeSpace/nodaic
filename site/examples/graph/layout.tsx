import { Graph, type GraphDirection } from '@nodaic/graph';
import { layoutGraph } from '@nodaic/graph/layout';
import { Segmented, Stack } from '@nodaic/ui';
import { useMemo, useState, type ReactElement } from 'react';

const items = [
  { id: 'order', label: 'Order' },
  { id: 'pay', label: 'Payment' },
  { id: 'stock', label: 'Stock' },
  { id: 'pack', label: 'Pack' },
  { id: 'send', label: 'Send' },
  { id: 'bill', label: 'Bill' },
];

const lines = [
  { from: 'order', to: 'pay' },
  { from: 'order', to: 'stock' },
  { from: 'pay', to: 'bill', label: 'paid' },
  { from: 'pay', to: 'pack' },
  { from: 'stock', to: 'pack' },
  { from: 'pack', to: 'send' },
  { from: 'order', to: 'send', label: 'address' },
];

export default function Layout(): ReactElement {
  const [direction, setDirection] = useState<GraphDirection>('right');
  const { nodes, edges } = useMemo(() => layoutGraph(items, lines, { direction }), [direction]);
  return (
    <Stack>
      <Segmented
        label="Direction"
        value={direction}
        onValueChange={setDirection}
        options={[
          { value: 'right', label: 'Right' },
          { value: 'left', label: 'Left' },
          { value: 'down', label: 'Down' },
          { value: 'up', label: 'Up' },
        ]}
      />
      <Graph label="Way of an order" nodes={nodes} edges={edges} direction={direction} />
    </Stack>
  );
}
