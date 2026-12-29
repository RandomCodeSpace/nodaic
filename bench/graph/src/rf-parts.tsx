// React Flow node and edge types, shared by the React Flow variants.
import { memo } from 'react';
import { Handle, Position, useReactFlow, type Edge, type EdgeProps, type Node, type NodeProps } from '@xyflow/react';
import type { GEdge, GNode } from './scene';
import type { EdgeStyle } from './paths';
import { EdgeBody, NodeCard } from './parts';

export type RfNode = Node<{ node: GNode }, 'card'>;
export type RfEdge = Edge<{ style: EdgeStyle }, 'line'>;

const CardNode = memo(function CardNode({ data, selected }: NodeProps<RfNode>) {
  return (
    <>
      <Handle type="target" position={Position.Left} className="port in" />
      <NodeCard node={data.node} selected={selected} />
      <Handle type="source" position={Position.Right} className="port out" />
    </>
  );
});

// React Flow starts an edge at the outer side of the port. The port has a radius of 5.
const LineEdge = memo(function LineEdge(p: EdgeProps<RfEdge>) {
  return <EdgeBody style={p.data!.style} x1={p.sourceX - 5} y1={p.sourceY} x2={p.targetX + 5} y2={p.targetY} label={p.label as string | undefined} selected={p.selected} />;
});

export const nodeTypes = { card: CardNode };
export const edgeTypes = { line: LineEdge };

export function toRfNode(n: GNode, x = n.x, y = n.y): RfNode {
  return {
    id: n.id,
    type: 'card',
    position: { x, y },
    width: n.w,
    height: n.h,
    data: { node: n },
    ariaLabel: `${n.title}, ${n.sub}`,
    handles: [
      { type: 'target', position: Position.Left, x: -5, y: 27, width: 10, height: 10 },
      { type: 'source', position: Position.Right, x: n.w - 5, y: 27, width: 10, height: 10 },
    ],
  };
}
export function toRfEdge(e: GEdge, style: EdgeStyle): RfEdge {
  return { id: e.id, type: 'line', source: e.source, target: e.target, data: { style }, ...(e.label ? { label: e.label } : {}) };
}

// Options for a graph in a documentation page: the plain wheel scrolls the page, ctrl + wheel zooms.
export const common = {
  nodeTypes,
  edgeTypes,
  minZoom: 0.02,
  maxZoom: 4,
  zoomOnScroll: false,
  preventScrolling: false,
  edgesFocusable: false,
  forceColorMode: 'light',
} as const;

export function Tools({ onFit }: { onFit?: () => void }) {
  const flow = useReactFlow();
  return (
    <div className="tools">
      <button aria-label="Zoom in" onClick={() => void flow.zoomIn()}>+</button>
      <button aria-label="Zoom out" onClick={() => void flow.zoomOut()}>-</button>
      <button aria-label="Fit" onClick={onFit ?? (() => void flow.fitView({ maxZoom: 1 }))}>[]</button>
    </div>
  );
}
