'use client';

import { cx, withRef } from '@nodaic/ui/internal';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { directionOf, type EdgesOf, type GroupsOf, type NodesOf } from './closed.ts';
import { linksOf } from './data.ts';
import type { Shown } from './engine.ts';
import type { LiveProps } from './live.tsx';
import { GraphList } from './list.tsx';
import { Drawing } from './picture.tsx';
import { useGraphWords } from './translation.tsx';
import type { GraphDirection, GraphEdge, GraphGroup, GraphNode, GraphPoint } from './types.ts';
import type { NativeProps } from '@nodaic/ui';

/** With more nodes, the server HTML has no picture, and the list has only the nodes in the view. */
const large = 300;
const nothing: readonly string[] = [];
const noGroups: readonly GraphGroup[] = [];

export interface GraphMove<Id extends string = string> {
  id: Id;
  position: GraphPoint;
}

export interface GraphConnection<Id extends string = string> {
  from: Id;
  to: Id;
}

export interface GraphDeletion<Node extends GraphNode = GraphNode> {
  nodes: Node[];
  /** Also the edges of the nodes. */
  edges: GraphEdge[];
}

interface GraphBase<Node extends GraphNode, Group extends GraphGroup> extends Omit<
  NativeProps<'div'>,
  'children' | 'onSelect'
> {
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
  onSelectedChange?: (ids: readonly Node['id'][]) => void;
  /** The user moved nodes. Put the new positions into `nodes`. Without it, nodes stay in their place. */
  onMove?: (moves: GraphMove<Node['id']>[]) => void;
  /** The user connected two nodes. Add an edge. Without it, the user cannot connect. */
  onConnect?: (connection: GraphConnection<Node['id']>) => void;
  /** The user deleted something. Take it out of your data, and offer a way back. */
  onDelete?: (items: GraphDeletion<Node>) => void;
  /** Return false for a connection that is not possible. */
  canConnect?: (connection: GraphConnection<Node['id']>) => boolean;
  /** The user can look and select, but not change the graph. */
  readOnly?: boolean;
  /** Shows the complete graph until the user moves the view. */
  fit?: boolean;
  /** The buttons for the zoom. */
  controls?: boolean;
  minimap?: boolean;
  /**
   * For a graph in a text or in a conversation. One finger and the Space key belong to the page, a finger selects a node
   * but does not move it, and a selected node fades what is not connected with it.
   */
  embedded?: boolean;
  /** Runs when the user moves the view or a node for the first time. */
  onTouch?: () => void;
  /** Shows the button "Reset layout" with the zoom buttons. Give it after the user moved a node. */
  onReset?: (() => void) | undefined;
  /** Own content for a node. Return nothing to keep the label. Give the node a `size`. */
  renderNode?: (node: Node) => ReactNode;
}

/** The application has the selection, or the graph has it. */
type Selection<Id extends string> =
  | {
      /** The ids of the selected nodes. */
      selected: readonly Id[];
      defaultSelected?: undefined;
    }
  | {
      selected?: undefined;
      /** The ids of the nodes that are selected at the start. */
      defaultSelected?: readonly Id[] | undefined;
    };

export type GraphProps<Node extends GraphNode = GraphNode, Group extends GraphGroup = GraphGroup> = GraphBase<
  Node,
  Group
> &
  Selection<NoInfer<Node['id']>>;

/** A graph that the user can move, zoom and change. The data stays in your application. */
export const Graph = withRef(function Graph<
  const Node extends GraphNode,
  const Group extends GraphGroup = never,
>(
  {
    label,
    nodes,
    edges,
    groups: panels,
    direction: way,
    selected,
    defaultSelected = nothing,
    onSelectedChange,
    onMove,
    onConnect,
    onDelete,
    canConnect,
    readOnly = false,
    fit = true,
    controls = true,
    minimap = false,
    embedded = false,
    onTouch,
    onReset,
    renderNode,
    className,
    ...rest
  }: GraphProps<Node, Group>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const direction = directionOf(way);
  const groups: readonly GraphGroup[] = panels ?? noGroups;
  const words = useGraphWords();
  const links = useMemo(() => linksOf(nodes, edges, groups), [nodes, edges, groups]);
  const [own, setOwn] = useState<readonly string[]>(defaultSelected);
  const ids: readonly string[] = selected ?? own;
  const marked = useMemo(() => new Set(ids), [ids]);
  const [Live, setLive] = useState<ComponentType<LiveProps> | null>(null);
  const [ready, setReady] = useState(false);
  const [shown, setShown] = useState<Shown>({ ids: [], inView: 0 });
  const open = useRef<((id: string) => void) | null>(null);
  const isLarge = nodes.length > large;

  // The picture is there first. The script for the movement comes later, in a file of its own.
  useEffect(() => {
    let here = true;
    const load = async (): Promise<void> => {
      try {
        const module = await import('./live.tsx');
        if (here) setLive(() => module.Live);
      } catch {
        // The picture stays if the file cannot load.
      }
    };
    void load();
    return () => {
      here = false;
    };
  }, []);

  const latest = useRef({ ids, onSelectedChange, controlled: selected !== undefined });
  useEffect(() => {
    latest.current = { ids, onSelectedChange, controlled: selected !== undefined };
  });
  const select = useCallback((next: readonly string[]) => {
    const { ids: old, onSelectedChange: tell, controlled } = latest.current;
    if (next.length === old.length && next.every((id) => old.includes(id))) return;
    latest.current.ids = next;
    if (!controlled) setOwn(next);
    tell?.(next);
  }, []);
  const onReady = useCallback(() => setReady(true), []);

  // The live part does not know the type of the node. It gives back the same objects.
  // oxlint-disable typescript/no-unsafe-type-assertion
  const render = renderNode as ((node: GraphNode) => ReactNode) | undefined;
  const remove = onDelete as ((items: GraphDeletion) => void) | undefined;
  // oxlint-enable typescript/no-unsafe-type-assertion

  return (
    <div
      {...rest}
      ref={ref}
      className={cx('nd-graph nd-diagram', className)}
      data-controls={controls || undefined}
      data-embedded={embedded || undefined}
    >
      {!ready && !isLarge && (
        <div className="nd-graph-stage nd">
          <Drawing
            label={label}
            nodes={nodes}
            groups={groups}
            links={links}
            direction={direction}
            selected={marked}
            renderNode={renderNode}
            reading={embedded}
          />
        </div>
      )}
      {Live && (
        <Live
          label={label}
          nodes={nodes}
          groups={groups}
          links={links}
          direction={direction}
          selected={marked}
          words={words}
          fit={fit}
          picture={!isLarge}
          controls={controls}
          minimap={minimap}
          embedded={embedded}
          onTouch={onTouch}
          onReset={onReset}
          renderNode={render}
          onSelect={select}
          onMove={readOnly ? undefined : onMove}
          onConnect={readOnly ? undefined : onConnect}
          onDelete={readOnly ? undefined : remove}
          canConnect={canConnect}
          onReady={onReady}
          onShown={isLarge ? setShown : undefined}
          openRef={open}
        />
      )}
      <GraphList
        nodes={nodes}
        groups={groups}
        links={links}
        words={words}
        selected={marked}
        only={isLarge ? shown : undefined}
        onOpen={ready ? (id) => open.current?.(id) : undefined}
      />
    </div>
  );
});
