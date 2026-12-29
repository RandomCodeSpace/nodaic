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
  edge: Pick<GraphEdge, 'tone' | 'open'>;
  /** The picture has both forms. The live graph knows the look, and has one. */
  shapes: Partial<EdgeShapes>;
  selected?: boolean;
}

function Form({ name, shape }: { name: string; shape: Shape }): ReactElement {
  return (
    <g className={name}>
      <path className="nd-graph-line" d={shape.line} />
      {shape.arrows && <path className="nd-graph-arrow" d={shape.arrows} />}
    </g>
  );
}

/** The text of a connection. It is not in `EdgeView`, because no line must cover it. */
export function LabelView({ text, shapes }: { text: string; shapes: Partial<EdgeShapes> }): ReactElement {
  return (
    <>
      {(['curve', 'metro'] as const).map((form) => {
        const middle = shapes[form]?.middle;
        return middle ? (
          <text
            key={form}
            className={`nd-graph-label nd-graph-${form}`}
            x={middle.x}
            y={middle.y}
            dy="0.35em"
          >
            {text}
          </text>
        ) : null;
      })}
    </>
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
      {shapes.curve && <Form name="nd-graph-curve" shape={shapes.curve} />}
      {shapes.metro && <Form name="nd-graph-metro" shape={shapes.metro} />}
    </g>
  );
}
