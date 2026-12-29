import { cx } from '@nodaic/ui/internal';
import type { ComponentProps, ReactElement, ReactNode } from 'react';
import { linksOf, type Links } from './data.ts';
import { boundsOf, boxOf, edgeShapes, reachOf, readable, type Box } from './geometry.ts';
import { GraphList } from './list.tsx';
import { EdgeView, LabelView, NodeView } from './parts.tsx';
import type { GraphDirection, GraphEdge, GraphNode } from './types.ts';
import { english, type GraphWords } from './words.ts';

interface DrawingProps<Node extends GraphNode> {
  label: string;
  nodes: readonly Node[];
  links: Links;
  direction: GraphDirection;
  selected: ReadonlySet<string>;
  renderNode?: ((node: Node) => ReactNode) | undefined;
}

/**
 * The graph as an SVG with attributes only, so a strict content policy accepts it. From right to left,
 * the CSS turns it around.
 */
export function Drawing<Node extends GraphNode>({
  label,
  nodes,
  links,
  direction,
  selected,
  renderNode,
}: DrawingProps<Node>): ReactElement {
  const boxes = nodes.map(boxOf);
  const reach: Box[] = [];
  const shapes = links.links.flatMap(({ id, edge, from, to, at, of, loops }) => {
    const [source, target] = [boxes[from], boxes[to]];
    if (!source || !target) return [];
    const way = { arrow: edge.arrow, via: edge.via, at, of, loops };
    const space = reachOf(direction, source, target, way);
    if (space) reach.push(space);
    return [{ id, edge, shapes: edgeShapes(direction, source, target, way) }];
  });
  const { x, y, width, height } = boundsOf([...boxes, ...reach]);
  return (
    <>
      {/* It keeps the space for a picture that a person can read. */}
      <svg
        className="nd-graph-space"
        width={Math.round(width * readable)}
        height={Math.round(height * readable)}
        aria-hidden="true"
      />
      <svg
        className="nd-graph-drawing"
        role="img"
        aria-label={label}
        width={width}
        height={height}
        viewBox={[x, y, width, height].join(' ')}
      >
        {shapes.map((shape) => (
          <EdgeView key={shape.id} edge={shape.edge} shapes={shape.shapes} />
        ))}
        {/* No line covers a text. */}
        {shapes.map((shape) =>
          shape.edge.label ? (
            <LabelView key={shape.id} text={shape.edge.label} shapes={shape.shapes} />
          ) : null,
        )}
        {nodes.map((node, at) => {
          const box = boxes[at];
          return (
            <g key={node.id} className="nd-graph-item">
              <foreignObject {...box}>
                <NodeView node={node} direction={direction} selected={selected.has(node.id)}>
                  {renderNode?.(node)}
                </NodeView>
              </foreignObject>
            </g>
          );
        })}
        {/* The ports are above the cards. */}
        <g className="nd-graph-curve">
          {shapes.map((shape) =>
            shape.shapes.curve.ends.map((end, at) => (
              <circle
                key={`${shape.id} ${String(at)}`}
                className="nd-graph-dot"
                cx={end.x}
                cy={end.y}
                r="3.5"
              />
            )),
          )}
        </g>
      </svg>
    </>
  );
}

export interface GraphPictureProps<Node extends GraphNode = GraphNode> extends Omit<
  ComponentProps<'figure'>,
  'children'
> {
  /** What the graph shows. A screen reader says it. */
  label: string;
  nodes: readonly Node[];
  edges: readonly GraphEdge[];
  direction?: GraphDirection;
  /** The ids of the nodes to mark. */
  selected?: readonly string[];
  /** Own content for a node. Return nothing to keep the label. */
  renderNode?: (node: Node) => ReactNode;
  /** Your texts, for a different language. */
  words?: Partial<GraphWords>;
}

/** A graph that does not move. It needs no script and works in server components. */
export function GraphPicture<Node extends GraphNode>({
  label,
  nodes,
  edges,
  direction = 'right',
  selected,
  renderNode,
  words,
  className,
  ...rest
}: GraphPictureProps<Node>): ReactElement {
  const links = linksOf(nodes, edges);
  const marked = new Set(selected);
  return (
    <figure {...rest} className={cx('nd-graph-picture', className)}>
      <div className="nd-graph-paper">
        <Drawing
          label={label}
          nodes={nodes}
          links={links}
          direction={direction}
          selected={marked}
          renderNode={renderNode}
        />
      </div>
      <figcaption className="nd-hidden">
        <GraphList nodes={nodes} links={links} words={{ ...english, ...words }} selected={marked} />
      </figcaption>
    </figure>
  );
}
