import { GraphPicture } from '@nodaic/graph';
import { layoutGraph } from '@nodaic/graph/layout';
import { detectType, parse } from 'pele';

interface Flow {
  name: string;
  direction: 'TB' | 'LR' | 'RL' | 'BT';
  nodes: { id: string; label: string }[];
  edges: { id: string; from: string; to: string; label: string; start: boolean; end: boolean }[];
}

export function readFlow(source: string): Flow {
  if (detectType(source) !== 'flowchart')
    throw new Error('Use a Mermaid flowchart. Other diagram types are not supported.');
  const model = parse(source, { maxEdges: 300 });
  if (model.type !== 'flowchart' || !model.nodes.size || model.nodes.size > 200)
    throw new Error('Use a flowchart with 1 to 200 nodes.');
  const d = model.direction;
  return {
    name: model.accTitle || model.title || 'Flowchart',
    direction: d === 'LR' || d === 'RL' || d === 'BT' ? d : 'TB',
    nodes: [...model.nodes.values()].map((n) => ({ id: n.id, label: n.text || n.id })),
    edges: model.edges.map((e, i) => ({
      id: e.id ?? String(i),
      from: e.start,
      to: e.end,
      label: e.text,
      start: !!e.type?.startsWith('double_'),
      end: e.type !== 'arrow_open',
    })),
  };
}

export function drawFlow(flow: Flow) {
  const known = new Set(flow.nodes.map(({ id }) => id));
  if (flow.edges.some(({ from, to }) => !known.has(from) || !known.has(to)))
    throw new Error('Connect the edges to nodes.');
  // A graph always goes in the direction of the text, or down.
  const direction = flow.direction === 'TB' || flow.direction === 'BT' ? 'down' : 'right';
  const { nodes, edges } = layoutGraph(
    flow.nodes.map(({ id, label }) => ({
      id,
      label,
      // About 8 pixels for each letter, and the dot.
      size: { width: Math.max(142, label.length * 8 + 44), height: 56 },
    })),
    flow.edges.map(({ start, end, label, ...edge }) => ({
      ...edge,
      label: label || undefined,
      arrow: start ? ('both' as const) : end ? ('end' as const) : undefined,
    })),
    { direction },
  );
  return <GraphPicture label={flow.name} nodes={nodes} edges={edges} direction={direction} />;
}
