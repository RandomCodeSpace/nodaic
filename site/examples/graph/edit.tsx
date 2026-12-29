import { Graph, type GraphEdge, type GraphNode } from '@nodaic/graph';
import { Button, Stack } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

interface Data {
  nodes: readonly GraphNode[];
  edges: readonly GraphEdge[];
}

const start: Data = {
  nodes: [
    { id: 'form', label: 'Form', position: { x: 0, y: 44 } },
    { id: 'check', label: 'Check', position: { x: 214, y: 0 } },
    { id: 'mail', label: 'Send mail', position: { x: 214, y: 88 } },
    { id: 'store', label: 'Store', position: { x: 428, y: 44 } },
  ],
  edges: [
    { from: 'form', to: 'check' },
    { from: 'check', to: 'store' },
  ],
};

export default function Edit(): ReactElement {
  const [data, setData] = useState(start);
  const [before, setBefore] = useState<readonly Data[]>([]);
  function change(next: Data): void {
    setBefore([...before, data]);
    setData(next);
  }
  return (
    <Stack>
      <Graph
        label="Answer to a form"
        nodes={data.nodes}
        edges={data.edges}
        onMove={(moves) => {
          const places = new Map(moves.map(({ id, position }) => [id, position]));
          change({
            ...data,
            nodes: data.nodes.map((node) => ({ ...node, position: places.get(node.id) ?? node.position })),
          });
        }}
        onConnect={(connection) => change({ ...data, edges: [...data.edges, connection] })}
        onDelete={({ nodes, edges }) =>
          change({
            nodes: data.nodes.filter((node) => !nodes.includes(node)),
            edges: data.edges.filter((edge) => !edges.includes(edge)),
          })
        }
      />
      <div>
        <Button
          disabled={before.length === 0}
          onClick={() => {
            setData(before.at(-1) ?? start);
            setBefore(before.slice(0, -1));
          }}
        >
          Undo
        </Button>
      </div>
    </Stack>
  );
}
