import { Graph, layout, type GraphLabel, type NodeLabel, type EdgeLabel } from '@dagrejs/dagre';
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

export function drawFlow(flow: Flow, marker: string) {
  const graph = new Graph<GraphLabel, NodeLabel, EdgeLabel>({ multigraph: true });
  graph.setGraph({ rankdir: flow.direction, marginx: 6, marginy: 6 });
  const labels = new Map(flow.nodes.map((n) => [n.id, n.label]));
  for (const { id, label } of flow.nodes) graph.setNode(id, { width: label.length * 10 + 36, height: 44 });
  for (const [i, e] of flow.edges.entries()) {
    if (!labels.has(e.from) || !labels.has(e.to)) throw new Error('Connect the edges to nodes.');
    graph.setEdge(e.from, e.to, { width: e.label.length * 10, height: e.label ? 24 : 0 }, String(i));
  }
  layout(graph);
  const { width, height } = graph.graph();
  const arrow = 'url(#' + marker + ')';
  const connections = flow.edges.map((e) =>
    [labels.get(e.from), e.label, e.start ? 'both ways with' : e.end ? 'to' : 'and', labels.get(e.to)]
      .filter(Boolean)
      .join(' '),
  );
  return (
    <figure>
      <svg
        role="img"
        aria-label={flow.name}
        viewBox={`0 0 ${String(width)} ${String(height)}`}
        className="docs-flow"
        textAnchor="middle"
        dominantBaseline="central"
        fill="currentColor"
      >
        <marker id={marker} markerWidth="8" markerHeight="8" refX="8" refY="4" orient="auto-start-reverse">
          <path d="M0 0L8 4L0 8Z" />
        </marker>
        {flow.edges.map((e, i) => {
          const edge = graph.edge(e.from, e.to, String(i));
          const points = edge.points?.map((p) => String(p.x) + ',' + String(p.y)).join(' ');
          return (
            <g key={e.id}>
              <polyline
                points={points}
                stroke="currentColor"
                fill="none"
                markerStart={e.start ? arrow : undefined}
                markerEnd={e.end ? arrow : undefined}
              />
              {e.label && (
                <text x={edge.x} y={edge.y}>
                  {e.label}
                </text>
              )}
            </g>
          );
        })}
        {flow.nodes.map(({ id, label }) => {
          const n = graph.node(id);
          return (
            <g key={id} transform={`translate(${String(n.x)} ${String(n.y)})`}>
              <rect
                x={-n.width / 2}
                y={-n.height / 2}
                width={n.width}
                height={n.height}
                rx="6"
                stroke="currentColor"
              />
              <text>{label}</text>
            </g>
          );
        })}
      </svg>
      <figcaption className="nd-hidden">
        {connections.length ? connections.join('. ') : [...labels.values()].join(', ')}
      </figcaption>
    </figure>
  );
}
