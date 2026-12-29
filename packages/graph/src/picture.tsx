import { cx } from '@nodaic/ui/internal';
import type { ReactElement, ReactNode } from 'react';
import { linksOf, type Links } from './data.ts';
import {
  boundsOf,
  boxOf,
  edgeShapes,
  freeMiddle,
  isVertical,
  levelAt,
  panelsOf,
  reachOf,
  readable,
  type Box,
  type Way,
} from './geometry.ts';
import { GraphList } from './list.tsx';
import { EdgeView, LabelView, NodeView, PanelView, TitleView } from './parts.tsx';
import type { GraphDirection, GraphEdge, GraphGroup, GraphNode } from './types.ts';
import { english, type GraphWords } from './words.ts';
import type { NativeProps } from '@nodaic/ui';

interface DrawingProps<Node extends GraphNode> {
  label: string;
  nodes: readonly Node[];
  groups: readonly GraphGroup[];
  links: Links;
  direction: GraphDirection;
  selected: ReadonlySet<string>;
  renderNode?: ((node: Node) => ReactNode) | undefined;
  /** Nodes with an address are links. */
  linked?: boolean;
}

/**
 * The graph as an SVG with attributes only, so a strict content policy accepts it. From right to left,
 * the CSS turns it around.
 */
export function Drawing<Node extends GraphNode>({
  label,
  nodes,
  groups,
  links,
  direction,
  selected,
  renderNode,
  linked = false,
}: DrawingProps<Node>): ReactElement {
  const boxes: (Box | undefined)[] = nodes.map(boxOf);
  const panels = panelsOf(groups, nodes, nodes.map(boxOf));
  const byId = new Map(panels.map((panel) => [panel.id, panel]));
  for (const { id } of groups) boxes.push(byId.get(id));
  const ways = links.links.flatMap(({ id, edge, from, to, at, of, loops }) => {
    const [source, target] = [boxes[from], boxes[to]];
    if (!source || !target) return [];
    const { arrow, head, line, via, labelAt } = edge;
    const way: Way = { arrow, head, line, via, labelAt, at, of, loops };
    return [{ id, edge, line: [source, target, way] as const }];
  });
  const reach: Box[] = [];
  const shapes = ways.map(({ id, edge, line }) => {
    const [source, target, way] = line;
    const space = reachOf(direction, ...line, edge.label);
    if (space) reach.push(space);
    return { id, edge, line, shapes: edgeShapes(direction, source, target, way) };
  });
  const labels = shapes.flatMap(({ id, edge, line, shapes: { curve, metro } }) => {
    if (!edge.label) return [];
    // A layout gives the label a place of its own.
    const others = edge.labelAt
      ? []
      : ways.filter((way) => way.id !== id && (way.edge.from === edge.from || way.edge.to === edge.to));
    const middle =
      others.length > 0
        ? freeMiddle(
            direction,
            ...line,
            others.map((way) => way.line),
          )
        : metro.middle;
    return [
      {
        id,
        text: edge.label,
        line: edge.line,
        places: {
          curve: { ...curve.middle, level: levelAt(curve.middle, panels) },
          metro: { ...middle, level: levelAt(middle, panels) },
        },
      },
    ];
  });
  const levels = new Map(panels.map((panel) => [panel.id, panel.level]));
  const { x, y, width, height } = boundsOf([...boxes.filter((box) => box !== undefined), ...reach]);
  const isLinked = linked && nodes.some(({ href }) => href !== undefined);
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
        // A link in a picture is not there for a screen reader, so a picture with links is a group.
        role={isLinked ? 'group' : 'img'}
        aria-label={label}
        width={width}
        height={height}
        viewBox={[x, y, width, height].join(' ')}
      >
        {panels.map((panel) => (
          <PanelView key={panel.id} panel={panel} />
        ))}
        {shapes.map((shape) => (
          <EdgeView key={shape.id} edge={shape.edge} shapes={shape.shapes} />
        ))}
        {/* No line covers a text. */}
        <g aria-hidden={isLinked || undefined}>
          {panels.map((panel) => (
            <TitleView key={panel.id} panel={panel} end={isVertical(direction)} />
          ))}
          {labels.map(({ id, ...rest }) => (
            <LabelView key={id} {...rest} />
          ))}
        </g>
        {nodes.map((node, at) => {
          const box = boxes[at];
          return (
            <g
              key={node.id}
              className="nd-graph-item"
              // The list has the other nodes.
              aria-hidden={(isLinked && node.href === undefined) || undefined}
            >
              <foreignObject {...box}>
                <NodeView
                  node={node}
                  direction={direction}
                  selected={selected.has(node.id)}
                  link={linked}
                  level={levels.get(node.group ?? '') ?? 0}
                >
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
  NativeProps<'figure'>,
  'children'
> {
  /** What the graph shows. A screen reader says it. */
  label: string;
  nodes: readonly Node[];
  edges: readonly GraphEdge[];
  /** The panels behind the nodes. A node has the id of its group in `group`. */
  groups?: readonly GraphGroup[];
  direction?: GraphDirection;
  /** The ids of the nodes to mark. */
  selected?: readonly string[];
  /** Own content for a node. Return nothing to keep the label. */
  renderNode?: (node: Node) => ReactNode;
  /** Your texts, for a different language. */
  words?: Partial<GraphWords>;
}

const nothing: readonly GraphGroup[] = [];

/** A graph that does not move. It needs no script and works in server components. */
export function GraphPicture<Node extends GraphNode>({
  label,
  nodes,
  edges,
  groups = nothing,
  direction = 'right',
  selected,
  renderNode,
  words,
  className,
  ...rest
}: GraphPictureProps<Node>): ReactElement {
  const links = linksOf(nodes, edges, groups);
  const marked = new Set(selected);
  return (
    <figure {...rest} className={cx('nd-graph-picture', className)}>
      <div className="nd-graph-paper">
        <Drawing
          label={label}
          nodes={nodes}
          groups={groups}
          links={links}
          direction={direction}
          selected={marked}
          renderNode={renderNode}
          linked
        />
      </div>
      <figcaption className="nd-hidden">
        <GraphList
          nodes={nodes}
          groups={groups}
          links={links}
          words={{ ...english, ...words }}
          selected={marked}
        />
      </figcaption>
    </figure>
  );
}
