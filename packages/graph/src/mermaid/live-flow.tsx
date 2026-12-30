import { useLayoutEffect } from '@nodaic/ui/internal';
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { windowOf } from '../geometry.ts';
import { Graph, type GraphMove } from '../graph.tsx';
import { GraphTranslation } from '../translation.tsx';
import type { GraphEdge, GraphNode } from '../types.ts';
import type { GraphWords } from '../words.ts';
import type { Flowchart } from './flowchart.ts';
import { flowRoom, sizeOf } from './plan.ts';

interface LiveFlowProps {
  chart: Flowchart;
  /** It goes down only because the place is narrow. */
  isTurned: boolean;
  label: string;
  words: GraphWords;
  /** The width of the place, in pixels. */
  width: number;
  /** The person has a view of their own, or it ends. */
  onHold: (isHeld: boolean) => void;
}

/** A line whose node moved has no use for the points of the layout. */
function freeEdges(edges: readonly GraphEdge[], moved: ReadonlySet<string>): GraphEdge[] {
  return edges.map((edge) => {
    if (!moved.has(edge.from) && !moved.has(edge.to)) return edge;
    const { via: _, labelAt: __, ...rest } = edge;
    return rest;
  });
}

/** A Mermaid flowchart as a live graph, in a part of a page. */
export function LiveFlow({ chart, isTurned, label, words, width, onHold }: LiveFlowProps): ReactElement {
  const [places, setPlaces] = useState<ReadonlyMap<string, GraphNode['position']>>(new Map());
  const box = useRef<HTMLDivElement>(null);

  const { nodes, edges, groups, direction } = chart;
  const height = useMemo(() => {
    const size = sizeOf(chart);
    return windowOf({ x: 0, y: 0, ...size }, flowRoom(size, isTurned, width)).height;
  }, [chart, isTurned, width]);
  useLayoutEffect(() => {
    box.current?.style.setProperty('--nd-graph-height', `${String(height)}px`);
  }, [height]);

  // A different view of the diagram has nothing of the person's own.
  useEffect(
    () => () => {
      onHold(false);
    },
    [onHold],
  );

  const shown = useMemo(() => {
    if (places.size === 0) return { nodes, edges };
    return {
      nodes: nodes.map((node) => Object.assign({}, node, { position: places.get(node.id) ?? node.position })),
      edges: freeEdges(edges, new Set(places.keys())),
    };
  }, [nodes, edges, places]);

  return (
    <GraphTranslation words={words}>
      <Graph
        ref={box}
        label={label}
        nodes={shown.nodes}
        edges={shown.edges}
        groups={groups}
        direction={direction}
        embedded
        onTouch={() => {
          onHold(true);
        }}
        onMove={(moves: GraphMove[]) => {
          onHold(true);
          setPlaces((old) => {
            const next = new Map(old);
            for (const { id, position } of moves) next.set(id, position);
            return next;
          });
        }}
        onReset={
          places.size > 0
            ? () => {
                setPlaces(new Map());
                onHold(false);
              }
            : undefined
        }
      />
    </GraphTranslation>
  );
}
