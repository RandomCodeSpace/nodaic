import { detectType, parse, register } from 'pele/core';
import flowchart from 'pele/diagrams/flowchart';
import { layoutGraph } from '../layout.ts';
import type { GraphDirection, GraphEdge, GraphNode } from '../types.ts';

register(flowchart);

export interface Flowchart {
  /** The title of the diagram, if the text has one. */
  label: string | undefined;
  /** What `accDescr` says. */
  description: string | undefined;
  nodes: GraphNode[];
  edges: GraphEdge[];
  direction: GraphDirection;
}

/**
 * Reads a Mermaid flowchart, and gives each node a place. Give the result to `Graph` or `GraphPicture`.
 * It throws an error with the line if the text is wrong.
 */
export function readFlowchart(text: string): Flowchart {
  if (detectType(text) !== 'flowchart') throw new Error('Use a Mermaid flowchart.');
  const model = parse(text, { maxEdges: 2000 });
  if (model.type !== 'flowchart') throw new Error('Use a Mermaid flowchart.');
  const direction = model.direction === 'LR' || model.direction === 'RL' ? 'right' : 'down';
  const graph = layoutGraph(
    [...model.nodes.values()].map(({ id, text: label = id }) => ({
      id,
      label,
      // About 8 pixels for each letter, and the dot.
      size: { width: Math.max(142, label.length * 8 + 44), height: 56 },
    })),
    model.edges.map((edge, index) => ({
      id: edge.id ?? String(index),
      from: edge.start,
      to: edge.end,
      label: edge.text || undefined,
      arrow: edge.type?.startsWith('double_')
        ? ('both' as const)
        : edge.type === 'arrow_open'
          ? undefined
          : ('end' as const),
    })),
    { direction },
  );
  return { ...graph, label: model.accTitle ?? model.title, description: model.accDescr, direction };
}
