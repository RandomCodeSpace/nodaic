import { cx, withRef } from '@nodaic/ui/internal';
import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import { arrowOf, directionOf, headOf, lineOf, type EdgesOf, type GroupsOf, type NodesOf } from './closed.ts';
import { linksOf, type Links } from './data.ts';
import {
  boundsOf,
  boxOf,
  edgeInPicture,
  freeMiddle,
  isVertical,
  levelAt,
  panelsOf,
  reachOf,
  windowOf,
  fitsColumn,
  complete,
  readable,
  type Box,
  type EdgeShapes,
  type Panel,
  type Room,
  type Way,
} from './geometry.ts';
import { GraphList } from './list.tsx';
import { Paper } from './paper.tsx';
import { CardView, cardSpace, EdgeView, LabelView, NodeView, PanelView, TitleView } from './parts.tsx';
import type { GraphDirection, GraphEdge, GraphGroup, GraphNode, GraphSize } from './types.ts';
import { english, type GraphWords } from './words.ts';
import type { NativeProps } from '@nodaic/ui';

interface Parts {
  /** The boxes of the nodes, and after them the panels of the groups */
  boxes: readonly (Box | undefined)[];
  panels: readonly Panel[];
  ways: readonly { id: string; edge: GraphEdge; line: readonly [Box, Box, Way] }[];
}

function partsOf(nodes: readonly GraphNode[], groups: readonly GraphGroup[], links: Links): Parts {
  const boxes: (Box | undefined)[] = nodes.map(boxOf);
  const panels = panelsOf(groups, nodes, nodes.map(boxOf));
  const byId = new Map(panels.map((panel) => [panel.id, panel]));
  for (const { id } of groups) boxes.push(byId.get(id));
  const ways = links.links.flatMap(({ id, edge, from, to, at, of, loops }) => {
    const [source, target] = [boxes[from], boxes[to]];
    if (!source || !target) return [];
    const { via, labelAt } = edge;
    const [arrow, head, line] = [arrowOf(edge.arrow), headOf(edge.head), lineOf(edge.line)];
    const way: Way = { arrow, head, line, via, labelAt, at, of, loops };
    return [{ id, edge, line: [source, target, way] as const }];
  });
  return { boxes, panels, ways };
}

/** All that a drawing needs to know about its places. */
export interface Measured extends Parts {
  direction: GraphDirection;
  shapes: readonly (Parts['ways'][number] & { shapes: EdgeShapes })[];
  bounds: Box;
}

export function measure(
  nodes: readonly GraphNode[],
  links: Links,
  groups: readonly GraphGroup[],
  direction: GraphDirection,
): Measured {
  const parts = partsOf(nodes, groups, links);
  const reach: Box[] = [];
  const shapes = parts.ways.map(({ id, edge, line }) => {
    const { shapes: both, reach: space } = edgeInPicture(direction, ...line, edge.label);
    if (space) reach.push(space);
    return { id, edge, line, shapes: both };
  });
  const bounds = boundsOf([...parts.boxes.filter((box) => box !== undefined), ...reach]);
  return { ...parts, direction, shapes, bounds };
}

/** The size of the complete drawing, with the space around it. */
export function graphSize(
  nodes: readonly GraphNode[],
  edges: readonly GraphEdge[],
  groups: readonly GraphGroup[],
  direction: GraphDirection,
): GraphSize {
  const { boxes, ways } = partsOf(nodes, groups, linksOf(nodes, edges, groups));
  const reach = ways.flatMap(({ edge, line }) => reachOf(direction, ...line, edge.label) ?? []);
  const { width, height } = boundsOf([...boxes.filter((box) => box !== undefined), ...reach]);
  return { width, height };
}

interface DrawingProps<Node extends GraphNode> {
  label: string;
  nodes: readonly Node[];
  places: Measured;
  selected: ReadonlySet<string>;
  renderNode?: ((node: Node) => ReactNode) | undefined;
  /** Nodes with an address are links. */
  linked?: boolean;
  /** The complete drawing is in its place. It does not scroll. */
  fit?: boolean | undefined;
  /** The place in a text. What has no space in it is outside of the window. */
  room?: Room | undefined;
  /** The form for a text to read. */
  reading?: boolean | undefined;
  /** The drawing for a narrow place. The CSS shows it there, and hides the other one. */
  isTurned?: boolean;
  /** The smallest size, if it is not the one of a picture that scrolls. */
  least?: number | undefined;
}

/**
 * The graph as an SVG with attributes only, so a strict content policy accepts it. From right to left,
 * the CSS turns it around.
 */
export function Drawing<Node extends GraphNode>({
  label,
  nodes,
  places: { direction, boxes, panels, ways, shapes, bounds },
  selected,
  renderNode,
  linked = false,
  fit = false,
  room,
  reading = false,
  isTurned = false,
  least = reading ? complete : readable,
}: DrawingProps<Node>): ReactElement {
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
  const { x, y, width, height } = bounds;
  const [first] = boxes;
  const shown =
    room && windowOf(bounds, room, first && { x: first.x + first.width / 2, y: first.y + first.height / 2 });
  const isLinked = linked && nodes.some(({ href }) => href !== undefined);
  return (
    <Paper width={width} label={label} fit={fit || !linked} isTurned={isTurned}>
      {/* It keeps the space for a picture that a person can read. */}
      <svg
        className="nd-graph-space nd"
        width={Math.round(width * least)}
        height={Math.round(height * least)}
        data-small={fitsColumn(width) || undefined}
        aria-hidden="true"
      />
      <svg
        className="nd-graph-drawing nd"
        // A link in a picture is not there for a screen reader, so a picture with links is a group.
        role={isLinked ? 'group' : 'img'}
        aria-label={label}
        width={shown?.width ?? width}
        height={shown?.height ?? height}
        viewBox={shown?.viewBox ?? [x, y, width, height].join(' ')}
        data-cut={shown?.cut}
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
          const own = renderNode?.(node);
          const hasOwn = own !== undefined && own !== null && typeof own !== 'boolean';
          const space = reading ? cardSpace(node, direction) : 0;
          return (
            <g
              key={node.id}
              className="nd-graph-item nd"
              // The list has the other nodes.
              aria-hidden={(isLinked && node.href === undefined) || undefined}
            >
              {reading && box && !hasOwn && (
                <foreignObject {...box} y={box.y + space} height={box.height - space * 2}>
                  <CardView node={node} selected={selected.has(node.id)} />
                </foreignObject>
              )}
              <foreignObject {...box}>
                <NodeView
                  node={node}
                  direction={direction}
                  selected={selected.has(node.id)}
                  link={linked}
                  reading={reading}
                  level={levels.get(node.group ?? '') ?? 0}
                >
                  {own}
                </NodeView>
              </foreignObject>
            </g>
          );
        })}
      </svg>
    </Paper>
  );
}

export interface GraphPictureProps<
  Node extends GraphNode = GraphNode,
  Group extends GraphGroup = GraphGroup,
> extends Omit<NativeProps<'figure'>, 'children'> {
  /** What the graph shows. A screen reader says it. */
  label: string;
  /**
   * @shown readonly Node[]
   */
  nodes: NodesOf<Node, Group>;
  /**
   * `from` and `to` are the ids of nodes or groups.
   * @shown readonly GraphEdge[]
   */
  edges: EdgesOf<Node, Group>;
  /**
   * The panels behind the nodes. A node has the id of its group in `group`.
   * @shown readonly GraphGroup[]
   */
  groups?: GroupsOf<Group>;
  direction?: GraphDirection;
  /** The ids of the nodes to mark. */
  selected?: readonly NoInfer<Node['id']>[];
  /** Own content for a node. Return nothing to keep the label. */
  renderNode?: (node: Node) => ReactNode;
  /** Your texts, for a different language. */
  words?: Partial<GraphWords>;
}

const nothing: readonly GraphGroup[] = [];

interface Turned<Node extends GraphNode> {
  nodes: readonly Node[];
  places: Measured;
}

/** What is in the figure: the picture, and the list for a screen reader. */
export function GraphContent<Node extends GraphNode, Group extends GraphGroup>({
  label,
  nodes,
  edges,
  groups: panels,
  direction: way,
  selected,
  renderNode,
  words,
  fit,
  room,
  reading,
  places,
  turned,
}: Pick<
  GraphPictureProps<Node, Group>,
  'label' | 'nodes' | 'edges' | 'groups' | 'direction' | 'selected' | 'renderNode' | 'words'
> &
  Pick<DrawingProps<Node>, 'fit' | 'room' | 'reading'> & {
    /** If they are known already. */
    places?: Measured;
    /** The same graph from top to bottom, for a page without a script. */
    turned?: Turned<Node> | undefined;
  }): ReactElement {
  const direction = directionOf(way);
  const groups: readonly GraphGroup[] = panels ?? nothing;
  const links = linksOf(nodes, edges, groups);
  const marked = new Set<string>(selected);
  return (
    <>
      <Drawing
        label={label}
        nodes={nodes}
        places={places ?? measure(nodes, links, groups, direction)}
        selected={marked}
        renderNode={renderNode}
        linked
        fit={fit}
        room={room}
        reading={reading}
      />
      {turned && (
        <Drawing
          label={label}
          nodes={turned.nodes}
          places={turned.places}
          selected={marked}
          renderNode={renderNode}
          linked
          reading={reading}
          isTurned
        />
      )}
      <figcaption className="nd-hidden nd">
        <GraphList
          nodes={nodes}
          groups={groups}
          links={links}
          words={{ ...english, ...words }}
          selected={marked}
        />
      </figcaption>
    </>
  );
}

/** A graph that does not move. It needs no script and works in server components. */
export const GraphPicture = withRef(function GraphPicture<
  const Node extends GraphNode,
  const Group extends GraphGroup = never,
>(
  {
    label,
    nodes,
    edges,
    groups,
    direction,
    selected,
    renderNode,
    words,
    className,
    ...rest
  }: GraphPictureProps<Node, Group>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const content = { label, nodes, edges, groups, direction, selected, renderNode, words };
  return (
    <figure {...rest} ref={ref} className={cx('nd-graph-picture nd-diagram', className)}>
      <GraphContent {...content} />
    </figure>
  );
});
