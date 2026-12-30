import type { ReactElement } from 'react';
import { Graph, GraphPicture, type GraphGroup, type GraphNode } from '../src/index.ts';
import { Chart, ChartControls, FreeChart, useChartView } from '../src/charts/index.ts';
import { layoutGraph } from '../src/layout.ts';
import { Mermaid, MermaidBlock, MermaidPicture } from '../src/mermaid/index.ts';
import { free, simple } from './chart-samples.ts';
import { samples } from './mermaid-samples.ts';

const groups = [
  { id: 'build', label: 'Build' },
  { id: 'deep', label: 'Checks', parent: 'build' },
  { id: 'out', label: 'Release' },
] as const satisfies readonly GraphGroup[];

/** Each kind of node, line and panel. */
const all = layoutGraph(
  [
    { id: 'fetch', label: 'Fetch', detail: '4 s', tone: 'success', kind: 'terminal', group: 'build' },
    { id: 'lint', label: 'Lint', detail: 'Runs', tone: 'info', group: 'deep' },
    { id: 'test', label: 'Test all of the packages\nin three browsers', tone: 'danger', group: 'deep' },
    { id: 'good', label: 'Good?', tone: 'warning', kind: 'decision', group: 'build' },
    { id: 'store', label: 'Store', tone: 'neutral', kind: 'store', group: 'out', href: '/store' },
    { id: 'notes', label: 'Notes', kind: 'document', group: 'out' },
  ],
  [
    { from: 'fetch', to: 'lint', tone: 'success', arrow: 'end' },
    { from: 'fetch', to: 'test', tone: 'danger', label: 'slow', arrow: 'both' },
    { from: 'lint', to: 'good', line: 'dotted', arrow: 'end', head: 'cross' },
    { from: 'test', to: 'good', line: 'thick', label: 'two\nlines', arrow: 'end' },
    { from: 'good', to: 'store', open: true, label: 'yes', arrow: 'end', head: 'circle' },
    { from: 'build', to: 'notes', arrow: 'end' },
  ],
  { groups },
);

const own = [
  { id: 'a', label: 'Own', size: { width: 180, height: 80 }, position: { x: 0, y: 0 } },
  { id: 'b', label: 'Normal', position: { x: 260, y: 12 } },
] satisfies GraphNode[];

const nothing = (): void => undefined;

/** A live graph starts when a person sees it or wants to use it. This is the sign of a focus, without a focus. */
export function wake(root: Element | Document = document): void {
  for (const stage of root.querySelectorAll('.nd-graph-stage'))
    stage.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
}

/** The live graph is there when its first view is. */
export async function ready(root: Element): Promise<void> {
  const wait = (): boolean =>
    [...root.querySelectorAll('.nd-graph')].every(
      (graph) => graph.querySelector('.nd-graph-live[data-ready]') && !graph.querySelector('.nd-graph-stage'),
    ) &&
    !root.querySelector('.nd-mermaid-place') &&
    !root.querySelector('.nd-diagram-body[data-view="live"]:not(:has(.nd-graph-live[data-ready]))') &&
    !root.querySelector('.nd-chart-area[data-state="wait"]') &&
    // A new block has the width of the last one until the observer tells its own. WebKit can need seconds for that. A drawing for
    // a wider place is wider than its box, or it is hidden while it turns.
    !root.querySelector('.nd-diagram-block:not([data-room]), .nd-diagram-body[style*="visibility"]') &&
    [...root.querySelectorAll('.nd-diagram-press')].every((place) =>
      [...place.querySelectorAll('.nd-graph-drawing')].every(
        (drawing) => Number(drawing.getAttribute('width')) <= place.clientWidth + 1,
      ),
    );
  // A new width comes one frame after the first picture.
  for (let step = 0, good = 0; step < 400 && good < 3; step++) {
    good = wait() ? good + 1 : 0;
    wake(root);
    await new Promise((done) => requestAnimationFrame(done));
  }
  if (!wait()) throw new Error('A graph did not start.');
}

function Controls(): ReactElement {
  const view = useChartView();
  return (
    <div>
      <Chart {...simple.lines} view={view} />
      <ChartControls view={view} />
    </div>
  );
}

export const parts = {
  Graph: (
    <Graph
      label="Steps"
      {...all}
      defaultSelected={['lint']}
      minimap
      onMove={nothing}
      onConnect={nothing}
      onDelete={nothing}
    />
  ),
  GraphOwn: (
    <Graph
      label="Own content"
      nodes={own}
      edges={[{ from: 'a', to: 'b' }]}
      renderNode={(node) =>
        node.id === 'a' && (
          <div>
            <p>A text</p>
            <button type="button">A button</button>
          </div>
        )
      }
    />
  ),
  GraphPicture: <GraphPicture label="Steps" {...all} selected={['test']} />,
  GraphDown: <GraphPicture label="Steps" {...all} direction="down" />,
  Mermaid: <Mermaid label="Steps" text={samples['flowchart'] ?? ''} />,
  MermaidSequence: <Mermaid label="Messages" text={samples['sequence'] ?? ''} />,
  MermaidPicture: <MermaidPicture label="Steps" text={samples['flowchart'] ?? ''} />,
  MermaidBlock: <MermaidBlock text={samples['flowchart'] ?? ''} />,
  MermaidBlockLive: <MermaidBlock defaultView="live" text={samples['flowchart'] ?? ''} />,
  MermaidBlockFault: <MermaidBlock text="flowchart LR\n a --> [" />,
  Chart: <Chart {...simple.bar} selected={2} onSelectedChange={nothing} />,
  ChartControls: <Controls />,
  FreeChart: <FreeChart option={free['line'] ?? {}} />,
  FreeChartFault: <FreeChart title="A fault" option={{ series: [{ type: 'none', data: [1] }] }} />,
} satisfies Record<string, ReactElement>;

/** All other kinds of diagrams. */
export const kinds: Record<string, ReactElement> = Object.fromEntries(
  Object.entries(samples).map(([kind, text]) => [
    kind,
    <MermaidPicture key={kind} label={kind} text={text} />,
  ]),
);
