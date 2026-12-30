import { useLayoutEffect } from '@nodaic/ui/internal';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Graph, type GraphMove } from '../graph.tsx';
import { GraphTranslation } from '../translation.tsx';
import type { GraphEdge, GraphNode } from '../types.ts';
import type { GraphWords } from '../words.ts';
import type { Flowchart, FlowItems } from './flowchart.ts';
import { bestFor, heightOf, sizeOf } from './plan.ts';

interface LiveFlowProps {
  items: FlowItems;
  chart: Flowchart;
  label: string;
  words: GraphWords;
  /** The width of the place, in pixels. */
  width: number;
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
export function LiveFlow({ items, chart, label, words, width }: LiveFlowProps): ReactElement {
  const [best, setBest] = useState({ chart, width });
  const [places, setPlaces] = useState<ReadonlyMap<string, GraphNode['position']>>(new Map());
  const touched = useRef(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // What the user arranged stays as it is.
    if (touched.current) return undefined;
    let active = true;
    const choose = async (): Promise<void> => {
      const found = await bestFor(items, chart, width, 'live');
      if (active && !touched.current) setBest({ chart: found, width });
    };
    void choose();
    return () => {
      active = false;
    };
  }, [items, chart, width]);

  const { nodes, edges, groups, direction } = best.chart;
  const height = useMemo(() => heightOf(sizeOf(best.chart), best.width), [best]);
  useLayoutEffect(() => {
    box.current?.style.setProperty('--nd-graph-height', `${String(height)}px`);
  }, [height]);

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
        onTouch={useCallback(() => {
          touched.current = true;
        }, [])}
        onMove={(moves: GraphMove[]) => {
          setPlaces((old) => {
            const next = new Map(old);
            for (const { id, position } of moves) next.set(id, position);
            return next;
          });
        }}
        onReset={
          places.size > 0
            ? () => {
                touched.current = false;
                setPlaces(new Map());
              }
            : undefined
        }
      />
    </GraphTranslation>
  );
}
