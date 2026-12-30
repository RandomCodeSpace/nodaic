// The compiler checks this file with `pnpm types`. Nothing runs here. Each rule has a correct and a wrong use.
/* oxlint-disable react/jsx-key -- the arrays only hold the examples */
import type { ReactElement } from 'react';
import { Graph, GraphPicture, type GraphEdge, type GraphNode, type GraphProps } from '../src/index.ts';
import { layoutGraph } from '../src/layout.ts';
import { Mermaid, MermaidBlock, MermaidPicture, readFlowchart } from '../src/mermaid/index.ts';

const at = { x: 0, y: 0 };
const known = [
  { id: 'a', label: 'A', position: at },
  { id: 'b', label: 'B', group: 'one', position: at },
] as const;
const groups = [
  { id: 'one', label: 'One' },
  { id: 'two', label: 'Two', parent: 'one' },
] as const;
declare const server: { nodes: GraphNode[]; edges: GraphEdge[]; selected: string[] };

export const correct: ReactElement[] = [
  <Graph label="x" nodes={known} groups={groups} edges={[{ from: 'a', to: 'one' }]} selected={['a']} />,
  <GraphPicture label="x" nodes={known} groups={groups} edges={[{ from: 'b', to: 'a' }]} selected={['b']} />,
  // The ids of a function are the ones of the nodes.
  <Graph
    label="x"
    nodes={known}
    groups={groups}
    edges={[]}
    onSelectedChange={(ids) => ids.filter((id) => id === 'a')}
    onMove={([first]) => first?.id === 'b'}
    onConnect={({ from }) => from === 'a'}
    onDelete={({ nodes }) => nodes.some(({ id }) => id === 'b')}
    canConnect={({ to }) => to !== 'a'}
    renderNode={(node) => node.label}
  />,
  // Data from a server, with ids that nobody knows.
  <Graph label="x" {...server} />,
  <Graph label="x" nodes={server.nodes} edges={server.edges} defaultSelected={server.selected} />,
  <GraphPicture label="x" {...server} direction="up" />,
  <GraphPicture
    label="x"
    {...layoutGraph(
      known.map(({ id, label }) => ({ id, label })),
      [],
    )}
  />,
  <MermaidPicture text="pie" />,
  <Mermaid
    text="pie"
    growing
    limits={{ edges: 50 }}
    height={200}
    onDrawn={({ height }) => height}
    fallback="Wait"
  />,
  <MermaidBlock
    text="pie"
    views={['live', 'source']}
    defaultView="live"
    onFault={({ kind }) => kind === 'time'}
  />,
  <MermaidBlock text="pie" view="picture" onViewChange={(view) => view === 'live'} title={<b>x</b>} />,
];

const { label: _, description: __, ...flowchart } = readFlowchart('flowchart LR\n a --> b');
export const fromText = <Graph label="x" {...flowchart} />;

export const wrong: ReactElement[] = [
  // @ts-expect-error -- a graph needs a name
  <Graph nodes={known} groups={groups} edges={[]} />,
  // @ts-expect-error -- no node and no group has this id
  <Graph label="x" nodes={known} groups={groups} edges={[{ from: 'a', to: 'c' }]} />,
  // @ts-expect-error -- the same for a picture
  <GraphPicture label="x" nodes={known} groups={groups} edges={[{ from: 'c', to: 'a' }]} />,
  // @ts-expect-error -- this node is not there
  <Graph label="x" nodes={known} groups={groups} edges={[]} selected={['c']} />,
  // @ts-expect-error -- a group cannot be selected
  <Graph label="x" nodes={known} groups={groups} edges={[]} defaultSelected={['one']} />,
  // @ts-expect-error -- the group of `b` is not there
  <Graph label="x" nodes={known} groups={[{ id: 'two', label: 'Two' }]} edges={[]} />,
  // @ts-expect-error -- `b` is in a group, and there are no groups
  <Graph label="x" nodes={known} edges={[]} />,
  // @ts-expect-error -- this parent is not there
  <Graph label="x" nodes={[]} groups={[{ id: 'one', label: 'One', parent: 'three' }]} edges={[]} />,
  // @ts-expect-error -- the application or the graph has the selection, not both
  <Graph label="x" nodes={known} groups={groups} edges={[]} selected={['a']} defaultSelected={['a']} />,
  // @ts-expect-error -- this direction does not exist
  <Graph label="x" nodes={known} groups={groups} edges={[]} direction="LR" />,
  // @ts-expect-error -- this tone does not exist
  <Graph label="x" nodes={[{ id: 'a', label: 'A', tone: 'red', position: at }]} edges={[]} />,
  // @ts-expect-error -- this kind does not exist
  <Graph label="x" nodes={[{ id: 'a', label: 'A', kind: 'star', position: at }]} edges={[]} />,
  // @ts-expect-error -- this line does not exist
  <Graph label="x" nodes={known} groups={groups} edges={[{ from: 'a', to: 'b', line: 'dashed' }]} />,
  // @ts-expect-error -- this arrow does not exist
  <Graph label="x" nodes={known} groups={groups} edges={[{ from: 'a', to: 'b', arrow: 'start' }]} />,
  // @ts-expect-error -- a node needs a position, and `layoutGraph` gives it
  <Graph label="x" nodes={[{ id: 'a', label: 'A' }]} edges={[]} />,
  // @ts-expect-error -- the look has the design
  <Graph label="x" nodes={known} groups={groups} edges={[]} style={{ color: 'red' }} />,
  // @ts-expect-error -- a diagram needs its text
  <MermaidPicture label="x" />,
  // @ts-expect-error -- this view does not exist
  <MermaidBlock text="pie" defaultView="code" />,
  // @ts-expect-error -- a view of the application needs a function that changes it
  <MermaidBlock text="pie" view="live" />,
  // @ts-expect-error -- the application or the block has the view, not both
  <MermaidBlock text="pie" view="live" defaultView="live" onViewChange={() => undefined} />,
  // @ts-expect-error -- this limit does not exist
  <Mermaid text="pie" limits={{ nodes: 5 }} />,
  // @ts-expect-error -- the look has the design
  <MermaidBlock text="pie" style={{ color: 'red' }} />,
];

layoutGraph([{ id: 'a', label: 'A' }], [{ from: 'a', to: 'a' }], { direction: 'left' });
// @ts-expect-error -- no node has this id
layoutGraph([{ id: 'a', label: 'A' }], [{ from: 'a', to: 'b' }]);
// @ts-expect-error -- this group is not there
layoutGraph([{ id: 'a', label: 'A', group: 'x' }], [], { groups: [{ id: 'one', label: 'One' }] });

export type Props = GraphProps<GraphNode & { extra: number }>;
