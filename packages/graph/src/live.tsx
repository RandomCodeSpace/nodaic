'use client';

import { MinusIcon, PlusIcon } from '@nodaic/ui';
import { icon, lessMotion } from '@nodaic/ui/internal';
import {
  EdgeLabelRenderer,
  Handle,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type ConnectionLineComponentProps,
  type EdgeProps,
  type FinalConnectionState,
  type NodeChangeset,
  type NodeProps,
  type Viewport,
} from '@xyflow/react';
import {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import type { Links } from './data.ts';
import {
  embeddedZoom,
  GraphEngine,
  maxZoom,
  sides,
  tones,
  type FlowEdge,
  type FlowNode,
  type FlowPanel,
  type Shown,
} from './engine.ts';
import { backOf, barOf, hasMouse } from './bar.ts';
import {
  cutSides,
  edgeShape,
  foot,
  isVertical,
  minZoom,
  cornerOf,
  type EdgeForm,
  type Start,
  type View,
} from './geometry.ts';
import { describe, groupNames } from './list.tsx';
import { CardView, cardSpace, EdgeView, LabelView, NodeView, TitleView, spoken } from './parts.tsx';
import type { GraphDirection, GraphEdge, GraphGroup, GraphNode, GraphPoint } from './types.ts';
import type { GraphWords } from './words.ts';
import { remOfPage } from './near.ts';
import type { Hand } from './stage.tsx';

export interface LiveProps {
  label: string;
  nodes: readonly GraphNode[];
  groups: readonly GraphGroup[];
  links: Links;
  direction: GraphDirection;
  selected: ReadonlySet<string>;
  words: GraphWords;
  fit: boolean;
  /** The page shows a picture of the graph until this part is ready. */
  picture: boolean;
  controls: boolean;
  minimap: boolean;
  embedded: boolean;
  onTouch?: (() => void) | undefined;
  onReset?: (() => void) | undefined;
  renderNode?: ((node: GraphNode) => ReactNode) | undefined;
  onSelect: (ids: readonly string[]) => void;
  onMove?: ((moves: { id: string; position: GraphPoint }[]) => void) | undefined;
  onConnect?: ((connection: { from: string; to: string }) => void) | undefined;
  onDelete?: ((items: { nodes: GraphNode[]; edges: GraphEdge[] }) => void) | undefined;
  canConnect?: ((connection: { from: string; to: string }) => boolean) | undefined;
  onReady: (live: Element) => void;
  /** What the person does on the picture. */
  handRef: RefObject<Hand>;
  /** The nodes for the list of a large graph: with new data, and after a movement stops. */
  onShown?: ((shown: Shown) => void) | undefined;
  /** The list for a screen reader opens a node with this. */
  openRef: { current: ((id: string) => void) | null };
}

interface Shared {
  engine: GraphEngine;
  direction: GraphDirection;
  rtl: boolean;
  words: GraphWords;
  renderNode: ((node: GraphNode) => ReactNode) | undefined;
  connect: boolean;
  form: EdgeForm;
  /** The form for a text to read. */
  reading: boolean;
  /** The user can press an edge, to delete it. */
  press: boolean;
  ready: () => void;
}

const SharedContext = createContext<Shared | null>(null);

function useShared(): Shared {
  const shared = useContext(SharedContext);
  if (!shared) throw new Error('A node is only for a graph.');
  return shared;
}

const positions = {
  left: Position.Left,
  right: Position.Right,
  top: Position.Top,
  bottom: Position.Bottom,
};

/** A panel has two ports that nobody sees, because React Flow connects ports. */
const PanelBox = memo(function PanelBox({ data }: NodeProps<FlowPanel>): ReactElement {
  const { engine, direction, rtl } = useShared();
  const [start, end] = sides[engine.flow];
  const { panel } = data;
  return (
    <>
      <Handle type="target" position={positions[start]} isConnectable={false} className="nd-graph-port nd" />
      <div
        className="nd-graph-panel nd"
        data-ground={panel.level % 2 === 1 ? 'panel' : undefined}
        data-tone={panel.tone}
      />
      <Handle type="source" position={positions[end]} isConnectable={false} className="nd-graph-port nd" />
      <EdgeLabelRenderer>
        <svg className="nd-graph-labels nd" width="1" height="1" aria-hidden="true">
          <TitleView panel={panel} end={rtl !== isVertical(direction)} />
        </svg>
      </EdgeLabelRenderer>
    </>
  );
});

const NodeBox = memo(function NodeBox({ data, selected }: NodeProps<FlowNode>): ReactElement {
  const { engine, direction, rtl, renderNode, connect, ready, reading } = useShared();
  const box = useRef<HTMLDivElement>(null);
  const { node, tab, level } = data;
  useEffect(ready, [ready]);
  useEffect(() => {
    if (!tab || !engine.arrive(node.id)) return;
    box.current?.closest<HTMLElement>('.react-flow__node')?.focus({ preventScroll: true });
  });
  const [start, end] = sides[engine.flow];
  const own = renderNode?.(node);
  const hasOwn = own !== undefined && own !== null && typeof own !== 'boolean';
  return (
    <>
      <Handle
        type="target"
        position={positions[start]}
        isConnectable={connect}
        className="nd-graph-port nd"
        data-rtl={rtl || undefined}
        aria-hidden="true"
      />
      {reading && !hasOwn && (
        // oxlint-disable-next-line react/forbid-dom-props -- this part is never in the HTML of a server
        <div className="nd-graph-card-box nd" style={{ inset: `${String(cardSpace(node, direction))}px 0` }}>
          <CardView node={node} selected={selected} />
        </div>
      )}
      <div ref={box} className="nd-graph-box nd" dir={rtl ? 'rtl' : undefined}>
        <NodeView node={node} direction={direction} selected={selected} level={level} reading={reading}>
          {own}
        </NodeView>
      </div>
      <Handle
        type="source"
        position={positions[end]}
        isConnectable={connect}
        className="nd-graph-port nd"
        data-rtl={rtl || undefined}
        aria-hidden="true"
      />
    </>
  );
});

const EdgeLine = memo(function EdgeLine({
  id,
  data,
  selected = false,
}: EdgeProps<FlowEdge>): ReactElement | null {
  const { engine, form, press } = useShared();
  const edge = engine.edgeOf(id);
  if (!data || !edge) return null;
  const shape = edgeShape(form, engine.flow, data.source, data.target, data.way);
  return (
    <>
      <EdgeView edge={edge} shapes={{ [form]: shape }} selected={selected} far={data.far} />
      {press && <path className="nd-graph-hit nd" d={shape.line} />}
      {edge.label && data.label && (
        <EdgeLabelRenderer>
          <svg
            className="nd-graph-labels nd"
            width="1"
            height="1"
            aria-hidden="true"
            data-far={data.far || undefined}
          >
            <LabelView text={edge.label} line={edge.line} places={{ [form]: data.label }} />
          </svg>
        </EdgeLabelRenderer>
      )}
    </>
  );
});

/** The line that follows the pointer. */
function NewLine({
  fromNode,
  fromHandle,
  toX,
  toY,
}: ConnectionLineComponentProps<FlowNode | FlowPanel>): ReactElement {
  const { engine, form } = useShared();
  const { x, y } = fromNode.internals.positionAbsolute;
  const node = { x, y, width: fromNode.width ?? 0, height: fromNode.height ?? 0 };
  const pointer = { x: toX, y: toY, width: 0, height: 0 };
  const back = fromHandle.type === 'target';
  const shape = edgeShape(form, engine.flow, back ? pointer : node, back ? node : pointer);
  return <EdgeView edge={open} shapes={{ [form]: shape }} />;
}
const open = { open: true };

const BackIcon = icon('BackIcon', 'M3 3v3.5h3.5M3.3 6.2A5.2 5.2 0 1 1 2.8 9');

const nodeTypes = { node: NodeBox, panel: PanelBox };
const edgeTypes = { edge: EdgeLine };

const arrows: Partial<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** The largest number of nodes in the list of a large graph. */
const listed = 100;

function isMac(): boolean {
  return /Mac|iPhone|iPad/.test(navigator.userAgent);
}

function LiveGraph(props: LiveProps): ReactElement {
  const {
    label,
    nodes,
    groups,
    links,
    direction,
    selected,
    words,
    fit,
    picture,
    renderNode,
    onSelect,
    onReady,
    handRef,
    onShown,
  } = props;
  const { onMove, onConnect, onDelete, canConnect, controls, embedded, onTouch, onReset } = props;
  const [least, most] = embedded ? [embeddedZoom.min, embeddedZoom.max] : [minZoom, maxZoom];
  const box = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLCanvasElement>(null);
  const map = useRef<HTMLCanvasElement>(null);
  const probes = useRef<HTMLDivElement>(null);
  const percent = useRef<HTMLButtonElement>(null);
  const dots = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLDivElement>(null);
  const help = useId();
  // React Flow gives a new object after its start. The first one works too, and a new one loads the data again.
  const [flow] = useState(useReactFlow<FlowNode | FlowPanel, FlowEdge>());
  const [rtl, setRtl] = useState(false);
  const [form, setForm] = useState<EdgeForm>('curve');
  const [message, setMessage] = useState('');
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [source, setSource] = useState<string | null>(null);
  const [drops, setDrops] = useState(0);
  const touched = useRef(false);
  const latestTouch = useRef(onTouch);
  useEffect(() => {
    latestTouch.current = onTouch;
  });
  const touch = useCallback((): void => {
    if (touched.current) return;
    touched.current = true;
    box.current?.toggleAttribute('data-touched', true);
    latestTouch.current?.();
  }, []);
  const limits = useMemo(() => ({ min: least, max: most }), [least, most]);
  /** The direction of the text in the first view. */
  const started = useRef<boolean | null>(null);
  /** The view at the start. The dots of the picture and of the live graph are the same there. */
  const origin = useRef<View>({ x: 0, y: 0, k: 1 });

  const [engine] = useState(
    () =>
      new GraphEngine({
        nodes,
        groups,
        links,
        direction,
        rtl: false,
        foot: 0,
        selected,
        selectedEdges: chosen,
      }),
  );
  const part = useSyncExternalStore(engine.subscribe, engine.current, engine.current);

  const go = useCallback(
    (view: View | null, animate = true) => {
      if (!view) return;
      const duration = animate && !lessMotion(box.current) ? 200 : 0;
      void flow.setViewport({ x: view.x, y: view.y, zoom: view.k }, { duration });
    },
    [flow],
  );

  const fitWord = words.fit;
  const startNow = useCallback((): Start => {
    const own = embedded && controls && hasMouse() ? barOf(fitWord, remOfPage()) : undefined;
    return engine.first(picture, fit, embedded, own);
  }, [engine, picture, fit, embedded, controls, fitWord]);
  /** All of the graph. If the first view shows it, this is the same one, with its place for the buttons. */
  const all = (): View => {
    const { view } = startNow();
    return cutSides(engine.bounds, view, engine) === undefined && embedded ? view : engine.fit();
  };

  // With a finger, one button brings the first view back. It stands where it covers the least.
  const placing = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(placing.current), []);
  const placeBack = useCallback(() => {
    const { rtl: isRtl } = engine.input;
    const { corner } = cornerOf(engine.boxes, engine.view, engine, backOf(remOfPage()), isRtl);
    if (back.current) back.current.dataset['corner'] = corner;
  }, [engine]);
  const followBack = useCallback(
    ({ x, y, k }: View) => {
      if (!box.current || !back.current) return;
      const { x: x0, y: y0, k: k0 } = origin.current;
      const isMoved = Math.abs(x - x0) > 1 || Math.abs(y - y0) > 1 || Math.abs(k / k0 - 1) > 0.005;
      if (isMoved && !box.current.hasAttribute('data-moved')) placeBack();
      box.current.toggleAttribute('data-moved', isMoved);
      // It does not jump while the fingers move.
      clearTimeout(placing.current);
      if (isMoved) placing.current = setTimeout(placeBack, 200);
    },
    [placeBack],
  );

  // A new list in each frame costs too much, so it waits until the movement stops.
  const listing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const tellShown = useCallback(() => {
    clearTimeout(listing.current);
    onShown?.(engine.look(listed));
  }, [engine, onShown]);
  useEffect(() => () => clearTimeout(listing.current), []);

  const follow = useCallback(
    ({ x, y, k }: View) => {
      engine.update({ x, y, k });
      followBack({ x, y, k });
      if (box.current) {
        const cut = embedded ? cutSides(engine.bounds, { x, y, k }, engine) : undefined;
        if (cut === undefined) box.current.removeAttribute('data-cut');
        else if (box.current.dataset['cut'] !== cut) box.current.dataset['cut'] = cut;
      }
      if (onShown) {
        clearTimeout(listing.current);
        listing.current = setTimeout(tellShown, 300);
      }
      const layer = dots.current;
      if (layer) {
        // The dots move with the graph. The layer is one tile larger than the box, so it only slides.
        const { x: x0, y: y0, k: k0 } = origin.current;
        const size = 20 * (k / k0) * (k < k0 / 2.5 ? 4 : 1);
        const shift = (now: number, first: number): number => ((now - (first * k) / k0) % size) - size;
        layer.style.transform = `translate(${String(shift(x, x0))}px, ${String(shift(y, y0))}px)`;
        if (layer.dataset['size'] !== String(size)) {
          layer.dataset['size'] = String(size);
          layer.style.setProperty('--nd-graph-tile', `${String(size)}px`);
          layer.style.inset = `0 ${String(-2 * size)}px ${String(-2 * size)}px 0`;
        }
      }
      const text = `${String(Math.round(k * 100))}%`;
      if (percent.current && percent.current.textContent !== text) percent.current.textContent = text;
    },
    [engine, embedded, tellShown, onShown, followBack],
  );

  // The first view, and the same view again if the box or the data changes before the user moves it.
  const reset = useCallback((): void => {
    const node = box.current;
    if (!node) return;
    engine.resize(node.clientWidth, node.clientHeight);
    const { rtl: now } = engine.input;
    const same = started.current === now;
    if (same && (touched.current || !fit)) {
      engine.update(engine.view, true);
      // React Flow can start again with its own view, for example in StrictMode.
      const { x, y } = flow.getViewport();
      if (Math.abs(x - engine.view.x) + Math.abs(y - engine.view.y) > 1) go(engine.view, false);
      return;
    }
    // If the direction of the text changes, the same part stays in the view.
    const start = startNow();
    const view = touched.current ? { ...engine.view, x: engine.width - engine.view.x } : start.view;
    started.current = now;
    origin.current = touched.current && embedded ? start.view : view;
    if (bar.current && !touched.current) {
      if (start.corner) bar.current.dataset['corner'] = start.corner;
      else delete bar.current.dataset['corner'];
    }
    follow(view);
    go(view, false);
  }, [engine, fit, embedded, flow, startNow, follow, go]);
  const latestReset = useRef(reset);
  useLayoutEffect(() => {
    latestReset.current = reset;
  }, [reset]);
  // It subscribes one time, together with the first render. React can run a later effect inside the callback of
  // a different ResizeObserver. A new subscription there is too late for the frame, and the browser reports an
  // error to the page.
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      // In a low place, the buttons would cover a step. See `reading.css`.
      if (entry) entry.target.toggleAttribute('data-low', entry.contentRect.height < 11 * remOfPage());
      latestReset.current();
    });
    if (box.current) observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const selection = useRef({ selected, chosen });
  // New data, or the end of a drag. The positions of the application count.
  useLayoutEffect(() => {
    // The elements of the old nodes are still there now, so this finds a focus that gets lost.
    const active = box.current?.contains(document.activeElement)
      ? document.activeElement?.closest<HTMLElement>('.react-flow__node')?.dataset['id']
      : undefined;
    const first = started.current === null;
    engine.load({
      nodes,
      groups,
      links,
      direction,
      rtl,
      foot: controls && !embedded ? foot : 0,
      selected: selection.current.selected,
      selectedEdges: selection.current.chosen,
    });
    reset();
    // The first list comes after the start. Later, a list with old nodes must not stay.
    if (!first) tellShown();
    if (active !== undefined && !links.index.has(active)) {
      if (nodes.length > 0) go(engine.focus(engine.tab));
      else box.current?.focus({ preventScroll: true });
    }
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- the end of a drag changes `drops`
  }, [engine, nodes, groups, links, direction, rtl, controls, embedded, drops, reset, tellShown, go]);
  useLayoutEffect(() => engine.setForm(form), [engine, form]);
  useLayoutEffect(() => {
    if (selection.current.selected === selected && selection.current.chosen === chosen) return;
    selection.current = { selected, chosen };
    engine.select(selected, chosen);
    tellShown();
  }, [engine, selected, chosen, tellShown]);

  useLayoutEffect(() => {
    const node = box.current;
    if (!node) return undefined;
    const read = (): void => {
      const style = getComputedStyle(node);
      setRtl(style.direction === 'rtl');
      setForm(style.getPropertyValue('--nd-graph-metro').trim() === 'none' ? 'curve' : 'metro');
      engine.repaint();
    };
    const detach = engine.attach(cover.current, probes.current);
    read();
    // The look, the scheme and the direction can change without React.
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, {
      subtree: true,
      attributeFilter: ['dir', 'data-nd-look', 'data-nd-scheme'],
    });
    const modes = ['(prefers-color-scheme: dark)', '(forced-colors: active)', '(prefers-contrast: more)'].map(
      (query) => matchMedia(query),
    );
    for (const mode of modes) mode.addEventListener('change', read);
    return () => {
      detach();
      observer.disconnect();
      for (const mode of modes) mode.removeEventListener('change', read);
    };
  }, [engine]);
  const { minimap } = props;
  useLayoutEffect(() => {
    if (!minimap) return undefined;
    engine.setMap(map.current);
    return () => engine.setMap(null);
  }, [engine, minimap]);

  // The first node calls this. One frame later, the browser has drawn the nodes below the picture.
  const drawing = useRef(0);
  const ready = useCallback(() => {
    if (drawing.current !== 0) return;
    let frames = 0;
    const show = (): void => {
      const { x, y } = flow.getViewport();
      // React Flow does not take a view before its own start. The graph must not show without its first view.
      if (Math.abs(x - engine.view.x) + Math.abs(y - engine.view.y) > 1 && frames++ < 10) {
        go(engine.view, false);
        drawing.current = requestAnimationFrame(show);
        return;
      }
      // A press on the picture is not at its end. Its click goes to the picture.
      if (handRef.current.isHeld) {
        drawing.current = requestAnimationFrame(show);
        return;
      }
      box.current?.setAttribute('data-ready', '');
      if (box.current) onReady(box.current);
    };
    drawing.current = requestAnimationFrame(show);
  }, [engine, flow, go, onReady, handRef]);
  useEffect(() => {
    if (nodes.length === 0) ready();
  }, [nodes.length, ready]);
  useEffect(
    () => () => {
      cancelAnimationFrame(drawing.current);
      drawing.current = 0;
    },
    [],
  );

  // --- changes

  const move = (list: readonly number[]): void => {
    touch();
    onMove?.(
      list.flatMap((at) => {
        const node = nodes[at];
        return node ? [{ id: node.id, position: engine.position(at) }] : [];
      }),
    );
    setDrops((count) => count + 1);
  };
  const start = useRef<{ at: number; x: number; y: number } | null>(null);

  const nameOf = (id: string): string => spoken(nodes[links.index.get(id) ?? -1]?.label ?? '');
  const connect = (from: string, to: string): void => {
    const [a, b] = [links.index.get(from), links.index.get(to)];
    if (a === undefined || b === undefined || !allowed(from, to)) return;
    touch();
    onConnect?.({ from, to });
    setMessage(words.connected(nameOf(from), nameOf(to)));
  };
  const allowed = (from: string, to: string): boolean =>
    from !== to &&
    !links.links.some(({ edge }) => edge.from === from && edge.to === to) &&
    (canConnect?.({ from, to }) ?? true);

  const remove = (): void => {
    if (!onDelete || (selected.size === 0 && chosen.size === 0)) return;
    const gone = nodes.filter(({ id }) => selected.has(id));
    const edges = links.links
      .filter(({ id, edge }) => chosen.has(id) || selected.has(edge.from) || selected.has(edge.to))
      .map(({ edge }) => edge);
    // The focus goes to a node that stays, near the first one.
    const at = links.index.get(gone[0]?.id ?? '');
    if (at !== undefined) {
      const near = [...(engine.into[at] ?? []), ...(engine.out[at] ?? [])]
        .flatMap((line) => [links.links[line]?.from ?? -1, links.links[line]?.to ?? -1])
        .find((other) => !selected.has(nodes[other]?.id ?? ''));
      const next = near ?? nodes.findIndex(({ id }) => !selected.has(id));
      if (next >= 0) go(engine.focus(next));
    }
    touch();
    onDelete({ nodes: gone, edges });
    onSelect([]);
    setChosen(new Set());
    setMessage(words.deleted(gone.length + edges.length));
  };

  // --- the keyboard

  const focus = useCallback((at: number) => go(engine.focus(at)), [engine, go]);
  const { openRef } = props;
  useEffect(() => {
    openRef.current = (id) => {
      const at = links.index.get(id);
      if (at === undefined) return;
      onSelect([id]);
      focus(at);
    };
    return () => {
      openRef.current = null;
    };
  }, [openRef, links, onSelect, focus]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const target = event.target instanceof Element ? event.target : null;
    const isNode = target?.classList.contains('react-flow__node') ?? false;
    if (!isNode && target !== box.current) return;
    const at = engine.tab;
    const node = nodes[at];
    const arrow = arrows[event.key];
    const { view } = engine;
    const zoom = (factor: number): void => {
      touch();
      go(around(engine, limits, factor));
    };
    if (arrow && event.altKey) {
      touch();
      go({ ...view, x: view.x - arrow[0] * 100, y: view.y - arrow[1] * 100 });
    } else if (arrow && event.shiftKey && isNode && node) {
      if (!onMove) return;
      const list = selected.has(node.id) ? [...selected].flatMap((id) => links.index.get(id) ?? []) : [at];
      for (const item of list) {
        const place = engine.boxes[item];
        if (place) engine.move(item, place.x + arrow[0] * 10, place.y + arrow[1] * 10);
      }
      const { x: left, y: top } = engine.position(at);
      move(list);
      setMessage(words.moved(spoken(node.label), left, top));
    } else if (arrow && !event.ctrlKey && !event.metaKey) {
      const next = isNode ? engine.next(at, arrow[0], arrow[1]) : at;
      if (next >= 0) {
        touch();
        focus(next);
      }
    } else if ((event.key === 'Enter' || (event.key === ' ' && !embedded)) && isNode && node) {
      if (source !== null) finish(node.id);
      else if (event.ctrlKey || event.metaKey) {
        onSelect(
          selected.has(node.id) ? [...selected].filter((id) => id !== node.id) : [...selected, node.id],
        );
      } else onSelect([node.id]);
      setChosen(new Set());
    } else if (event.key === 'Escape') {
      if (source !== null) setSource(null);
      else {
        onSelect([]);
        setChosen(new Set());
      }
    } else if (event.key === 'Delete' || event.key === 'Backspace') remove();
    else if (event.key === '+' || event.key === '=') zoom(1.25);
    else if (event.key === '-') zoom(0.8);
    else if (event.key === '0' && !event.ctrlKey && !event.metaKey) go(all());
    else if (event.key === 'c' && !event.ctrlKey && !event.metaKey && onConnect && isNode && node) {
      setSource(node.id);
      setMessage(words.connecting(spoken(node.label)));
    } else return;
    event.preventDefault();
  };

  /** The second node of a connection from the keyboard. A connection that is there goes away. */
  const finish = (to: string): void => {
    const from = source;
    setSource(null);
    if (from === null) return;
    const old = links.links.find(({ edge }) => edge.from === from && edge.to === to);
    if (!old) connect(from, to);
    else if (onDelete) {
      onDelete({ nodes: [], edges: [old.edge] });
      setMessage(words.disconnected(nameOf(from), nameOf(to)));
    }
  };

  // --- the pointer

  usePinch(box, flow, touch, limits, embedded);
  useFinger(box, handRef);
  useWheel(box, hint, (event) => {
    const space = box.current?.getBoundingClientRect();
    if (!space) return;
    touch();
    const factor = 2 ** (-event.deltaY * (event.deltaMode === 1 ? 0.05 : 0.002));
    go(around(engine, limits, factor, event.clientX - space.left, event.clientY - space.top), false);
  });

  const press = (event: PointerEvent<HTMLCanvasElement>): void => {
    if (event.type === 'pointermove' && event.buttons === 0) return;
    const place = event.currentTarget.getBoundingClientRect();
    touch();
    if (event.type === 'pointerdown') event.currentTarget.setPointerCapture(event.pointerId);
    go(
      engine.jump({ x: event.clientX - place.left, y: event.clientY - place.top }, place.width, place.height),
      false,
    );
  };

  const canEdge = Boolean(onConnect);
  const canDelete = Boolean(onDelete);
  const shared = useMemo<Shared>(
    () => ({
      engine,
      direction,
      rtl,
      words,
      renderNode,
      connect: canEdge,
      form,
      press: canDelete,
      reading: embedded,
      ready,
    }),
    [engine, direction, rtl, words, renderNode, canEdge, canDelete, form, ready, embedded],
  );

  // React Flow gives these attributes to the element that gets the focus.
  const near = useMemo(() => {
    if (!embedded || selected.size === 0) return null;
    const ids = new Set(selected);
    for (const { edge } of links.links) {
      if (selected.has(edge.from)) ids.add(edge.to);
      if (selected.has(edge.to)) ids.add(edge.from);
    }
    return ids;
  }, [embedded, selected, links]);
  const shownNodes = useMemo(() => {
    const names = groupNames(groups);
    return [
      ...part.panels,
      ...part.nodes.map((node) => {
        const next = attributes(
          node,
          describe(node.data.node, names, words, node.selected ?? false),
          words.node,
        );
        return near && !near.has(node.id) ? { ...next, className: 'nd-graph-far' } : next;
      }),
    ];
  }, [part.panels, part.nodes, groups, words, near]);
  const shownEdges = useMemo(
    () =>
      near
        ? part.edges.map((edge) =>
            edge.data && !selected.has(edge.source) && !selected.has(edge.target)
              ? { ...edge, data: { ...edge.data, far: true } }
              : edge,
          )
        : part.edges,
    [part.edges, near, selected],
  );

  return (
    <SharedContext.Provider value={shared}>
      <div
        ref={box}
        className="nd-graph-live nd"
        tabIndex={-1}
        role="presentation"
        onKeyDown={onKeyDown}
        onFocus={(event) => {
          const at = links.index.get(
            event.target.closest<HTMLElement>('.react-flow__node')?.dataset['id'] ?? '',
          );
          if (at !== undefined) engine.enter(at);
        }}
        data-connecting={source !== null || undefined}
      >
        <div ref={dots} className="nd-graph-dots nd" />
        <ReactFlow<FlowNode | FlowPanel, FlowEdge>
          aria-label={label}
          aria-describedby={help}
          nodes={shownNodes}
          edges={shownEdges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          connectionLineComponent={NewLine}
          minZoom={least}
          maxZoom={most}
          zoomOnScroll={false}
          preventScrolling={false}
          autoPanOnNodeFocus={false}
          disableKeyboardA11y
          nodesFocusable={false}
          edgesFocusable={false}
          deleteKeyCode={null}
          panActivationKeyCode={null}
          nodesDraggable={Boolean(onMove)}
          nodesConnectable={canEdge}
          connectionRadius={40}
          zIndexMode="manual"
          elevateEdgesOnSelect={false}
          elevateNodesOnSelect={false}
          onNodesChange={(changes: NodeChangeset<FlowNode | FlowPanel>) => {
            const { selected: added, not } = engine.change(changes);
            if (added.length === 0 && not.length === 0) return;
            const gone = new Set(not);
            onSelect([...new Set([...selected, ...added])].filter((id) => !gone.has(id)));
          }}
          onNodeClick={(event, node) => {
            if (!event.ctrlKey && !event.metaKey && !event.shiftKey) onSelect([node.id]);
            setChosen(new Set());
          }}
          onEdgeClick={(_, edge) => {
            if (!canDelete) return;
            onSelect([]);
            setChosen(new Set([edge.id]));
          }}
          onPaneClick={(event) => {
            const place = box.current?.getBoundingClientRect();
            const at =
              engine.part.cover && place
                ? engine.hit({ x: event.clientX - place.left, y: event.clientY - place.top })
                : -1;
            onSelect(at >= 0 ? [nodes[at]?.id ?? ''] : []);
            setChosen(new Set());
            setSource(null);
          }}
          onNodeDragStart={(_, node) => {
            const at = links.index.get(node.id);
            const place = engine.boxes[at ?? -1];
            start.current = at === undefined || !place ? null : { at, x: place.x, y: place.y };
          }}
          onNodeDragStop={(_, node, dragged) => {
            const first = start.current;
            const place = first && engine.boxes[first.at];
            const list = new Set(dragged.flatMap(({ id }) => links.index.get(id) ?? []));
            if (!first || !place || (place.x === first.x && place.y === first.y)) return;
            // React Flow does not know the selected nodes outside of the view.
            if (selected.has(node.id))
              for (const id of selected) {
                const at = links.index.get(id);
                const other = engine.boxes[at ?? -1];
                if (at === undefined || !other || list.has(at)) continue;
                engine.move(at, other.x + place.x - first.x, other.y + place.y - first.y);
                list.add(at);
              }
            move([...list]);
          }}
          isValidConnection={(line) => allowed(line.source, line.target)}
          onConnect={({ source: from, target: to }: Connection) => connect(from, to)}
          onConnectEnd={(event, state: FinalConnectionState) => {
            // A connection can also end on the node itself, not only on its port.
            const place = box.current?.getBoundingClientRect();
            const end = 'changedTouches' in event ? event.changedTouches[0] : event;
            if (state.isValid || !place || !end || !state.fromNode) return;
            const at = engine.hit({ x: end.clientX - place.left, y: end.clientY - place.top });
            const other = nodes[at]?.id;
            if (other === undefined) return;
            if (state.fromHandle?.type === 'target') connect(other, state.fromNode.id);
            else connect(state.fromNode.id, other);
          }}
          onInit={() => go(engine.view, false)}
          onMove={(event, { x: left, y: top, zoom }: Viewport) => {
            if (event) touch();
            follow({ x: left, y: top, k: zoom });
          }}
          attributionPosition="bottom-right"
        />
        <canvas ref={cover} className="nd-graph-cover nd" aria-hidden="true" hidden />
        {minimap && (
          <canvas
            ref={map}
            className="nd-graph-map nd"
            aria-hidden="true"
            onPointerDown={press}
            onPointerMove={press}
          />
        )}
        {controls && (
          <div
            ref={bar}
            className="nd-graph-controls nd"
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `fieldset` is for form controls
            role="group"
            aria-label={words.controls}
          >
            <button
              type="button"
              aria-label={words.zoomOut}
              title={words.zoomOut}
              onClick={() => {
                touch();
                go(around(engine, limits, 0.8));
              }}
            >
              <MinusIcon />
            </button>
            <button
              ref={percent}
              type="button"
              className="nd-graph-percent nd"
              title={words.actualSize}
              onClick={() => {
                touch();
                go(around(engine, limits, 1 / engine.view.k));
              }}
            >
              100%
            </button>
            <button
              type="button"
              aria-label={words.zoomIn}
              title={words.zoomIn}
              onClick={() => {
                touch();
                go(around(engine, limits, 1.25));
              }}
            >
              <PlusIcon />
            </button>
            <button type="button" onClick={() => go(all())}>
              {words.fit}
            </button>
            {onReset && (
              <button
                type="button"
                onClick={() => {
                  touched.current = false;
                  box.current?.removeAttribute('data-touched');
                  onReset();
                }}
              >
                {words.resetLayout}
              </button>
            )}
          </div>
        )}
        {controls && embedded && (
          <div ref={back} className="nd-graph-controls nd-graph-back nd">
            <button
              type="button"
              aria-label={words.resetView}
              title={words.resetView}
              onClick={() => {
                touched.current = false;
                box.current?.removeAttribute('data-touched');
                // The button goes away with the first view, and the focus must not get lost.
                box.current?.focus({ preventScroll: true });
                const { view } = startNow();
                origin.current = view;
                go(view);
              }}
            >
              <BackIcon />
            </button>
          </div>
        )}
        <div ref={hint} className="nd-graph-hint nd" aria-hidden="true">
          {words.zoomHint(isMac() ? '⌘' : 'Ctrl')}
        </div>
        <div ref={probes} hidden>
          {tones.map((tone) => (
            <i key={tone} className="nd-graph-probe nd" data-tone={tone || undefined}>
              <i className="nd-graph-mark nd" />
            </i>
          ))}
          <i className="nd-graph-probe nd" data-open="" />
          <i className="nd-graph-probe nd" data-text="" />
          <i className="nd-graph-probe nd" data-ground="panel" />
        </div>
        <p id={help} hidden>
          {[
            words.help,
            onMove && words.helpMove,
            onConnect && words.helpConnect,
            onDelete && words.helpDelete,
          ]
            .filter(Boolean)
            .join(' ')}
        </p>
        <output className="nd-hidden nd">{message}</output>
      </div>
    </SharedContext.Provider>
  );
}

const known = new WeakMap<FlowNode, { text: string; node: FlowNode }>();

/** The same object for the same node, so that React Flow does not draw it again. */
function attributes(node: FlowNode, text: string, role: string): FlowNode {
  const old = known.get(node);
  if (old?.text === text) return old.node;
  const next: FlowNode = {
    ...node,
    ariaLabel: text,
    ariaRole: 'group',
    domAttributes: { tabIndex: node.data.tab ? 0 : -1, 'aria-roledescription': role },
  };
  known.set(node, { text, node: next });
  return next;
}

interface Zoom {
  min: number;
  max: number;
}

/** A different zoom. This point stays in its place. */
function around(
  engine: GraphEngine,
  { min, max }: Zoom,
  factor: number,
  left = engine.width / 2,
  top = engine.height / 2,
): View {
  const { x, y, k } = engine.view;
  const next = Math.min(max, Math.max(min, k * factor));
  return { k: next, x: left - ((left - x) * next) / k, y: top - ((top - y) * next) / k };
}

/** Sets `data-finger` while the person uses a finger, and takes it away with the mouse or the keyboard. */
function useFinger(box: { current: HTMLDivElement | null }, handRef: RefObject<Hand>): void {
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return undefined;
    const set = (isFinger: boolean): void => {
      element.toggleAttribute('data-finger', isFinger);
    };
    set(handRef.current.isFinger ?? !hasMouse());
    const point = ({ type, pointerType }: globalThis.PointerEvent): void => {
      if (type === 'pointerdown' || pointerType === 'mouse') set(pointerType === 'touch');
    };
    const key = (): void => set(false);
    const controller = new AbortController();
    const options = { capture: true, signal: controller.signal };
    element.addEventListener('pointerdown', point, options);
    element.addEventListener('pointermove', point, options);
    element.addEventListener('keydown', key, options);
    // The Tab key comes from a different part.
    element.addEventListener('keyup', key, options);
    return () => controller.abort();
  }, [box, handRef]);
}

/** React Flow ignores a pinch if a finger is on a node that can move. This is for that pinch. */
function usePinch(
  box: { current: HTMLDivElement | null },
  flow: ReturnType<typeof useReactFlow<FlowNode | FlowPanel, FlowEdge>>,
  touch: () => void,
  { min, max }: Zoom,
  embedded: boolean,
): void {
  useEffect(() => {
    const element = box.current;
    if (!element) return undefined;
    let last: { size: number; x: number; y: number } | null = null;
    const read = ([a, b]: readonly Touch[]): typeof last => {
      if (!a || !b) return null;
      const place = element.getBoundingClientRect();
      return {
        size: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1,
        x: (a.clientX + b.clientX) / 2 - place.left,
        y: (a.clientY + b.clientY) / 2 - place.top,
      };
    };
    const start = (event: TouchEvent): void => {
      const touches = [...event.touches];
      // One finger scrolls the page. The browser still makes a click of a short touch, so it selects.
      if (embedded && touches.length === 1) {
        event.stopPropagation();
        return;
      }
      const onNode = touches.some(
        ({ target }) => target instanceof Element && target.closest('.react-flow__node'),
      );
      if (touches.length !== 2 || !(onNode || embedded)) return;
      last = read(touches);
      touch();
      event.stopPropagation();
    };
    const move = (event: TouchEvent): void => {
      if (!last) return;
      event.stopPropagation();
      if (event.cancelable) event.preventDefault();
      const now = read([...event.touches]);
      if (!now) return;
      const view = flow.getViewport();
      const zoom = Math.min(max, Math.max(min, (view.zoom * now.size) / last.size));
      const factor = zoom / view.zoom;
      void flow.setViewport({
        zoom,
        x: now.x - (last.x - view.x) * factor,
        y: now.y - (last.y - view.y) * factor,
      });
      last = now;
    };
    const end = (event: TouchEvent): void => {
      if (event.touches.length < 2) last = null;
    };
    const options = { capture: true, passive: false };
    element.addEventListener('touchstart', start, options);
    element.addEventListener('touchmove', move, options);
    element.addEventListener('touchend', end, options);
    element.addEventListener('touchcancel', end, options);
    return () => {
      element.removeEventListener('touchstart', start, options);
      element.removeEventListener('touchmove', move, options);
      element.removeEventListener('touchend', end, options);
      element.removeEventListener('touchcancel', end, options);
    };
  }, [box, flow, touch, min, max, embedded]);
}

/**
 * The plain wheel scrolls the page. Somebody who points at the graph and scrolls sees how to zoom. React Flow
 * zooms with Ctrl and with a pinch. While the page can scroll, it ignores the Command key.
 */
function useWheel(
  box: { current: HTMLDivElement | null },
  hint: { current: HTMLDivElement | null },
  onZoom: (event: WheelEvent) => void,
): void {
  const zoom = useRef(onZoom);
  useEffect(() => {
    zoom.current = onZoom;
  });
  useEffect(() => {
    const element = box.current;
    if (!element) return undefined;
    let pointed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const point = (): void => {
      pointed = true;
    };
    const wheel = (event: WheelEvent): void => {
      if (event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        event.stopPropagation();
        zoom.current(event);
      }
      const show = pointed && !event.ctrlKey && !event.metaKey;
      // A page that scrolls below the pointer does not show it again.
      pointed = false;
      if (!show) return;
      hint.current?.setAttribute('data-visible', '');
      clearTimeout(timer);
      timer = setTimeout(() => hint.current?.removeAttribute('data-visible'), 1500);
    };
    element.addEventListener('pointermove', point);
    element.addEventListener('wheel', wheel, { capture: true, passive: false });
    return () => {
      clearTimeout(timer);
      element.removeEventListener('pointermove', point);
      element.removeEventListener('wheel', wheel, { capture: true });
    };
  }, [box, hint]);
}

export function Live(props: LiveProps): ReactElement {
  return (
    <ReactFlowProvider>
      <LiveGraph {...props} />
    </ReactFlowProvider>
  );
}
