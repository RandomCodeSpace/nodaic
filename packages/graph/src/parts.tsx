import type { ReactElement, ReactNode } from 'react';
import type { EdgeShapes, Shape } from './geometry.ts';
import type { GraphDirection, GraphEdge, GraphNode } from './types.ts';

export interface NodeViewProps {
  node: GraphNode;
  direction: GraphDirection;
  selected: boolean;
  /** Own content in place of the label. */
  children?: ReactNode;
}

/** A card or a station. The tokens of the look select the form. */
export function NodeView({ node, direction, selected, children }: NodeViewProps): ReactElement {
  const own = children !== undefined && children !== null;
  return (
    <div
      className="nd-graph-node"
      data-tone={node.tone}
      data-direction={direction}
      data-selected={selected || undefined}
      data-own={own || undefined}
      data-alone={node.detail === undefined || undefined}
    >
      {own ? (
        children
      ) : (
        <>
          <span className="nd-graph-mark" data-icon={node.icon ? true : undefined}>
            {node.icon}
          </span>
          <span className="nd-graph-name" title={node.label}>
            <span>{node.label}</span>
          </span>
          {node.detail !== undefined && <span className="nd-graph-detail">{node.detail}</span>}
        </>
      )}
    </div>
  );
}

interface EdgeViewProps {
  edge: Pick<GraphEdge, 'label' | 'tone' | 'open'>;
  /** The picture has both forms. The live graph knows the look, and has one. */
  shapes: Partial<EdgeShapes>;
  selected?: boolean;
}

function Form({
  name,
  shape,
  label,
}: {
  name: string;
  shape: Shape;
  label: string | undefined;
}): ReactElement {
  return (
    <g className={name}>
      <path className="nd-graph-line" d={shape.line} />
      {shape.arrows && <path className="nd-graph-arrow" d={shape.arrows} />}
      {label && (
        <text className="nd-graph-label" x={shape.middle.x} y={shape.middle.y} dy="0.35em">
          {label}
        </text>
      )}
    </g>
  );
}

/** The look shows one of the forms, so server HTML is correct in each look. */
export function EdgeView({ edge, shapes, selected = false }: EdgeViewProps): ReactElement {
  return (
    <g
      className="nd-graph-edge"
      data-tone={edge.tone}
      data-open={edge.open || undefined}
      data-selected={selected || undefined}
    >
      {shapes.curve && <Form name="nd-graph-curve" shape={shapes.curve} label={edge.label} />}
      {shapes.metro && <Form name="nd-graph-metro" shape={shapes.metro} label={edge.label} />}
    </g>
  );
}
