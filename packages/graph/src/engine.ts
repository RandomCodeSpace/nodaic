// Between the data of the application and React Flow. React Flow gets only the nodes near the view. This
// file selects them, and draws a graph that is too small to read, and the minimap, on a canvas.
import type { Edge, Node, NodeChangeset } from '@xyflow/react';
import type { Link, Links } from './data.ts';
import { arrowOf, headOf, lineOf, toneOf } from './closed.ts';
import {
  boundsOf,
  boxOf,
  edgeShape,
  fitView,
  flowOf,
  freeMiddle,
  isAhead,
  isVertical,
  levelAt,
  minZoom,
  panelsOf,
  placeOf,
  reachOf,
  station,
  cornerOf,
  firstView,
  type Bar,
  type Box,
  type EdgeForm,
  type Flow,
  type Panel,
  type Start,
  type View,
  type Way,
} from './geometry.ts';
import { labelLetter, lineHeight, nameLines } from './text.ts';
import type { GraphDirection, GraphEdge, GraphGroup, GraphNode, GraphPoint } from './types.ts';

export type FlowNode = Node<{ node: GraphNode; tab: boolean; level: number }, 'node'>;
/** The panel of a group. It is a node of React Flow, so that a line can end at it. */
export type FlowPanel = Node<{ panel: Panel }, 'panel'>;
export type FlowEdge = Edge<
  {
    source: Box;
    target: Box;
    way: Way;
    label: (GraphPoint & { level: number }) | undefined;
    /** A different node is selected. */
    far?: boolean;
  },
  'edge'
>;

export interface Input {
  nodes: readonly GraphNode[];
  groups: readonly GraphGroup[];
  links: Links;
  direction: GraphDirection;
  rtl: boolean;
  /** The height at the bottom that has the buttons. */
  foot: number;
  selected: ReadonlySet<string>;
  selectedEdges: ReadonlySet<string>;
}

export interface Part {
  panels: FlowPanel[];
  nodes: FlowNode[];
  edges: FlowEdge[];
  /** The canvas covers the nodes, because they are too small, or because they are not all there yet. */
  cover: boolean;
}

/** The nodes that the list of a large graph has, and the number of nodes in the view. */
export interface Shown {
  ids: readonly string[];
  inView: number;
}

export const maxZoom = 2.5;
/** In a text, a graph does not get so small that it looks empty, or so large that it is lost. */
export const embeddedZoom = { min: 0.1, max: 2 } as const;
/** Below this zoom, nobody can read a node. */
const small = 0.4;
/** The part of the view that is ready on each side. */
const margin = 0.25;
/** The number of nodes to add in one frame: below the canvas, and outside of the view. */
const group = 30;
const few = 24;

/** The order of the probes that the canvas reads its colors from. A node without a state is the first. */
export const tones = ['', 'neutral', 'info', 'work', 'success', 'warning', 'attention', 'danger'] as const;

export class GraphEngine {
  input: Input;
  flow: Flow = 'right';
  bounds: Box = boundsOf([]);
  view: View = { x: 0, y: 0, k: 1 };
  width = 0;
  height = 0;
  /** The one node that the Tab key goes to. */
  tab = 0;
  part: Part = { panels: [], nodes: [], edges: [], cover: false };
  boxes: Box[] = [];
  /** The panels by the place of their group. A group without a node has none. */
  private panels: (Panel | undefined)[] = [];
  private levels = new Map<string, number>();
  /** The look has curves or a metro map. */
  private form: EdgeForm = 'curve';
  /** The connections of each node. */
  out: number[][] = [];
  into: number[][] = [];

  /** The node gets the focus when it is in the page. */
  private wanted: string | null = null;
  private listeners = new Set<() => void>();
  private cache: (FlowNode | undefined)[] = [];
  private edges: (FlowEdge | undefined)[] = [];
  private window = { left: 0, top: 0, right: 0, bottom: 0, k: 0 };
  private tiny = false;
  /** There is new data. */
  private stale = true;
  private filling = 0;
  /** The canvas is above nodes that are not all there. */
  private covering = false;
  private frame = 0;
  private lines: Map<string, Path2D[]> | null = null;
  /** The colors of the look, until it changes. */
  private palette: Colors | null = null;
  private map: HTMLCanvasElement | null = null;
  private mapImage: HTMLCanvasElement | null = null;
  private mapColor = '#888';
  private mapSize = { width: 0, height: 0 };
  private cover: HTMLCanvasElement | null = null;
  private probes: HTMLElement | null = null;

  private loaded = false;

  constructor(input: Input) {
    this.input = input;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  current = (): Part => this.part;

  private show(part: Part): void {
    this.part = part;
    for (const listener of this.listeners) listener();
  }

  attach(cover: HTMLCanvasElement | null, probes: HTMLElement | null): () => void {
    this.cover = cover;
    this.probes = probes;
    this.repaint();
    return () => {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.stop();
      this.cover = this.probes = null;
    };
  }

  /** The application can turn the minimap on and off. */
  setMap(map: HTMLCanvasElement | null): void {
    this.map = map;
    this.measureMap();
    if (map) this.paint();
  }

  private measureMap(): void {
    // A read in each frame makes the browser calculate the layout.
    this.mapSize = { width: this.map?.clientWidth ?? 0, height: this.map?.clientHeight ?? 0 };
    this.mapImage = null;
  }

  /** Takes new data. The positions of the application replace the positions of a drag. */
  load(input: Input): void {
    const before = this.loaded ? this.input.nodes : [];
    this.loaded = true;
    this.input = input;
    const { nodes, links, direction, rtl } = input;
    this.flow = flowOf(direction, rtl);
    this.boxes = nodes.map(boxOf);
    if (rtl) for (const box of this.boxes) box.x = -box.x - box.width;
    this.panels = [];
    this.setPanels();
    const reach: Box[] = [];
    for (const link of links.links) {
      const [source, target] = [this.end(link.from), this.end(link.to)];
      if (!source || !target) continue;
      if (link.of === 1 && !link.edge.via && isAhead(this.flow, source, target)) continue;
      const space = reachOf(this.flow, source, target, this.way(link), link.edge.label);
      if (space) reach.push(space);
    }
    this.bounds = boundsOf([...this.boxes, ...this.shownPanels(), ...reach]);
    this.out = [...nodes, ...input.groups].map(() => []);
    this.into = [...nodes, ...input.groups].map(() => []);
    for (const [at, { from, to }] of links.links.entries()) {
      this.out[from]?.push(at);
      this.into[to]?.push(at);
    }
    // If the node is gone, the next one takes its place, or the one before it.
    const next =
      before.slice(this.tab).find(({ id }) => links.index.has(id)) ??
      before.slice(0, this.tab).findLast(({ id }) => links.index.has(id));
    const first = links.index.get(next?.id ?? '') ?? nodes.findIndex(({ id }) => input.selected.has(id));
    this.tab = Math.max(0, first);
    this.cache = [];
    this.edges = [];
    this.lines = null;
    this.mapImage = null;
    this.stale = true;
  }

  /** The box of a node, or the panel of a group. The groups come after the nodes. */
  private end(at: number): Box | undefined {
    const { length } = this.input.nodes;
    return at < length ? this.boxes[at] : this.panels[at - length];
  }

  private shownPanels(): Panel[] {
    return this.panels.filter((panel) => panel !== undefined);
  }

  /** The panels follow their nodes. One that did not change stays the same object. */
  private setPanels(): void {
    const { groups, nodes } = this.input;
    if (groups.length === 0) return;
    const byId = new Map(panelsOf(groups, nodes, this.boxes).map((panel) => [panel.id, panel]));
    this.panels = groups.map(({ id }, at) => {
      const old = this.panels[at];
      const next = byId.get(id);
      const same =
        old &&
        next &&
        ['x', 'y', 'width', 'height', 'tone'].every(
          (key) => Reflect.get(old, key) === Reflect.get(next, key),
        );
      return same ? old : next;
    });
    this.levels = new Map(this.shownPanels().map(({ id, level }) => [id, level]));
  }

  /** The nodes of a group, also the ones in its groups. */
  private members(at: number): number[] {
    const { nodes, groups } = this.input;
    const wanted = groups[at - nodes.length];
    if (!wanted) return [at];
    const byId = new Map(groups.map((item) => [item.id, item]));
    return [...nodes.keys()].filter((index) => {
      let up = byId.get(nodes[index]?.group ?? '');
      for (let step = 0; up && up !== wanted && step < groups.length; step++) up = byId.get(up.parent ?? '');
      return up === wanted;
    });
  }

  setForm(form: EdgeForm): void {
    if (form === this.form) return;
    this.form = form;
    this.edges = [];
    this.lines = null;
    this.update(this.view, true);
  }

  private way({ edge, at, of, loops }: Link): Way {
    const { arrow, head, line, via, labelAt } = edge;
    return {
      arrow: arrowOf(arrow),
      head: headOf(head),
      line: lineOf(line),
      via: via?.map((point) => this.mirror(point)),
      labelAt: labelAt && this.mirror(labelAt),
      at,
      of,
      loops,
    };
  }

  /** Takes a new selection, and keeps the positions. */
  select(selected: ReadonlySet<string>, selectedEdges: ReadonlySet<string>): void {
    this.input = { ...this.input, selected, selectedEdges };
    this.update(this.view, true);
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.measureMap();
  }

  fit(least = 0): View {
    const space = { width: this.width, height: Math.max(1, this.height - this.input.foot) };
    // The first node is in the view, also if the graph is larger than it.
    const [first] = this.boxes;
    const middle = first && { x: first.x + first.width / 2, y: first.y + first.height / 2 };
    const view = fitView(this.bounds, space, this.input.rtl, least, middle);
    return { ...view, k: Math.max(minZoom, view.k) };
  }

  /** The first view. With a picture from the server, it is the same as the one of the picture. */
  first(picture: boolean, fit: boolean, embedded: boolean, bar: Bar | undefined): Start {
    const { rtl } = this.input;
    if (picture)
      return firstView(this.bounds, this.boxes, this, { rtl, embedded, controls: this.input.foot > 0, bar });
    const { x, y, width } = this.bounds;
    const view = fit ? this.fit() : { k: 1, x: rtl ? this.width - x - width : -x, y: -y };
    const place = bar && cornerOf(this.boxes, view, this, bar, rtl);
    return { view, corner: place?.covered === 0 ? place.corner : undefined };
  }

  edgeOf(id: string): GraphEdge | undefined {
    return this.input.links.links[this.input.links.lines.get(id) ?? -1]?.edge;
  }

  // --- the nodes near the view

  update(view: View, again = false): void {
    const force = again || this.stale;
    this.stale = false;
    this.view = view;
    const { x, y, k } = view;
    const left = -x / k;
    const top = -y / k;
    const right = (this.width - x) / k;
    const bottom = (this.height - y) / k;
    const old = this.window;
    if (k < small) {
      if (!this.tiny || force) {
        this.stop();
        this.tiny = true;
        // The node with the focus stays, so that the keyboard does not lose its place.
        const node = this.node(this.tab);
        this.show({ panels: [], nodes: node ? [node] : [], edges: [], cover: true });
      }
    } else if (
      force ||
      this.tiny ||
      left < old.left ||
      top < old.top ||
      right > old.right ||
      bottom > old.bottom ||
      k > old.k * 1.6
    ) {
      const wide = (right - left) * margin;
      const high = (bottom - top) * margin;
      this.window = { left: left - wide, top: top - high, right: right + wide, bottom: bottom + high, k };
      const grow = this.tiny || this.covering;
      this.tiny = false;
      this.collect(grow, force && !grow);
    }
    this.paint();
  }

  private inside({ x, y, width, height }: Box): boolean {
    const { left, top, right, bottom } = this.window;
    return x + width > left && x < right && y + height > top && y < bottom;
  }

  private collect(grow: boolean, all: boolean): void {
    const { links } = this.input.links;
    const need = new Set<number>();
    for (const [at, box] of this.boxes.entries()) if (this.inside(box)) need.add(at);
    if (this.boxes.length > 0) need.add(this.tab);
    const lines: number[] = [];
    // This runs while the graph moves, so it makes no objects.
    const { left, top, right, bottom } = this.window;
    for (let at = 0; at < links.length; at++) {
      const link = links[at];
      const a = this.end(link?.from ?? -1);
      const b = this.end(link?.to ?? -1);
      if (!link || !a || !b) continue;
      let [x1, y1] = [Math.min(a.x, b.x), Math.min(a.y, b.y)];
      let x2 = Math.max(a.x + a.width, b.x + b.width);
      let y2 = Math.max(a.y + a.height, b.y + b.height);
      for (const point of link.edge.via ?? []) {
        const x = this.input.rtl ? -point.x : point.x;
        x1 = Math.min(x1, x);
        x2 = Math.max(x2, x);
        y1 = Math.min(y1, point.y);
        y2 = Math.max(y2, point.y);
      }
      if (x2 <= left || x1 >= right || y2 <= top || y1 >= bottom) continue;
      lines.push(at);
      // React Flow draws an edge only if it has both nodes.
      need.add(link.from).add(link.to);
    }
    // There are few groups, so all of their panels in the window come at once.
    const { length } = this.input.nodes;
    const panels: FlowPanel[] = [];
    for (const [at, panel] of this.panels.entries()) {
      const isEnd = need.delete(length + at);
      if (panel && (isEnd || this.inside(panel))) panels.push(this.panel(panel));
    }
    // A group is above the group around it.
    panels.sort((a, b) => a.data.panel.level - b.data.panel.level);
    this.stop();

    // Many new nodes in one frame stop the movement. Nodes in the view come first. The others come later,
    // before the user sees them. After the picture of the canvas, it stays until all nodes are there.
    const { index } = this.input.links;
    // The nodes that are there keep their order, because a new order moves their elements in the page.
    const now = this.part.nodes.map(({ id }) => index.get(id) ?? -1).filter((at) => need.delete(at));
    const later: number[] = [];
    for (const at of need) (at === this.tab || (!grow && this.visible(at)) ? now : later).push(at);
    const size = grow ? group : few;
    const step = (): void => {
      now.push(...later.splice(0, all ? later.length : size));
      const done = later.length === 0;
      this.filling = done ? 0 : requestAnimationFrame(step);
      this.covering = grow && !done;
      const here = new Set(now);
      const has = (at = -1): boolean => at >= length || here.has(at);
      const edges = lines.filter((at) => has(links[at]?.from) && has(links[at]?.to));
      this.show({
        panels,
        nodes: this.all(now),
        edges: edges.map((at) => this.edge(at)),
        cover: this.covering,
      });
      if (grow) this.paint();
    };
    step();
  }

  private visible(at: number): boolean {
    const { x, y, k } = this.view;
    const box = this.boxes[at];
    return (
      box !== undefined &&
      (box.x + box.width) * k + x > 0 &&
      box.x * k + x < this.width &&
      (box.y + box.height) * k + y > 0 &&
      box.y * k + y < this.height
    );
  }

  /** The selected nodes, and then the first nodes in the view, up to a limit. */
  look(limit: number): Shown {
    const { nodes, links, selected } = this.input;
    const ids = new Set([...selected].filter((id) => links.index.has(id)).slice(0, limit));
    let inView = 0;
    for (const [at, node] of nodes.entries()) {
      if (!this.visible(at)) continue;
      inView++;
      if (ids.size < limit) ids.add(node.id);
    }
    return { ids: [...ids], inView };
  }

  private stop(): void {
    cancelAnimationFrame(this.filling);
    this.filling = 0;
    this.covering = false;
  }

  mirror({ x, y }: GraphPoint): GraphPoint {
    return { x: this.input.rtl ? -x : x, y };
  }

  private all(list: readonly number[]): FlowNode[] {
    return list.flatMap((at) => this.node(at) ?? []);
  }

  /** The same object as before if nothing changed. Then React Flow does not draw the node again. */
  private node(at: number): FlowNode | undefined {
    const node = this.input.nodes[at];
    const box = this.boxes[at];
    if (!node || !box) return undefined;
    const old = this.cache[at];
    const selected = this.input.selected.has(node.id);
    const tab = at === this.tab;
    if (old && old.selected === selected && old.data.tab === tab) return old;
    const { x, y, width, height } = box;
    const next: FlowNode = {
      ...old,
      id: node.id,
      type: 'node',
      position: { x, y },
      width,
      height,
      measured: { width, height },
      selected,
      zIndex: 3,
      data: {
        node,
        tab,
        level: this.levels.get(node.group ?? '') ?? 0,
      },
      handles: this.ports(box),
    };
    this.cache[at] = next;
    return next;
  }

  private ports({ width, height }: Box): NonNullable<FlowNode['handles']> {
    const [start, end] = sides[this.flow];
    const port = (side: Side, type: 'source' | 'target'): PortBox => ({
      type,
      position: side,
      x: side === 'left' ? -12 : side === 'right' ? width - 12 : width / 2 - 12,
      y: side === 'top' ? -12 : side === 'bottom' ? height - 12 : height / 2 - 12,
      width: 24,
      height: 24,
    });
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the sides are the values of the enum
    return [port(start, 'target'), port(end, 'source')] as unknown as NonNullable<FlowNode['handles']>;
  }

  private panelCache = new WeakMap<Panel, FlowPanel>();

  private panel(panel: Panel): FlowPanel {
    const old = this.panelCache.get(panel);
    if (old) return old;
    const { x, y, width, height } = panel;
    const next: FlowPanel = {
      id: panelId(panel.id),
      type: 'panel',
      position: { x, y },
      width,
      height,
      measured: { width, height },
      zIndex: 0,
      draggable: false,
      selectable: false,
      // A press goes through it to the empty space.
      style: { pointerEvents: 'none' },
      domAttributes: { 'aria-hidden': true },
      data: { panel },
      handles: this.ports(panel),
    };
    this.panelCache.set(panel, next);
    return next;
  }

  private edge(at: number): FlowEdge {
    const link = this.input.links.links[at];
    const [source, target] = [this.end(link?.from ?? -1), this.end(link?.to ?? -1)];
    if (!link || !source || !target) throw new Error('The edge has no node.');
    const old = this.edges[at];
    const selected = this.input.selectedEdges.has(link.id);
    // The place of a label can change with the lines beside it.
    const label = link.edge.label ? this.labelOf(at, link, source, target) : undefined;
    const last = old?.data;
    if (
      last?.source === source &&
      last.target === target &&
      old?.selected === selected &&
      last.label?.x === label?.x &&
      last.label?.y === label?.y &&
      last.label?.level === label?.level
    )
      return old;
    const next: FlowEdge = {
      id: link.id,
      type: 'edge',
      zIndex: 1,
      source: link.from < this.input.nodes.length ? link.edge.from : panelId(link.edge.from),
      target: link.to < this.input.nodes.length ? link.edge.to : panelId(link.edge.to),
      selected,
      data: { source, target, way: this.way(link), label },
    };
    this.edges[at] = next;
    return next;
  }

  private labelOf(at: number, link: Link, source: Box, target: Box): GraphPoint & { level: number } {
    const { links } = this.input.links;
    const way = this.way(link);
    const beside =
      this.form === 'curve' || way.labelAt
        ? []
        : [...(this.out[link.from] ?? []), ...(this.into[link.to] ?? [])]
            .filter((other) => other !== at)
            // A node with very many lines has no free place in any case.
            .slice(0, 60)
            .flatMap((other) => {
              const line = links[other];
              const [a, b] = [this.end(line?.from ?? -1), this.end(line?.to ?? -1)];
              return line && a && b ? [[a, b, this.way(line)] as const] : [];
            });
    const place =
      beside.length > 0
        ? freeMiddle(this.flow, source, target, way, beside)
        : edgeShape(this.form, this.flow, source, target, way).middle;
    return { ...place, level: levelAt(place, this.shownPanels()) };
  }

  // --- changes from React Flow

  /** A drag changes the positions here. The application gets them at the end. */
  change(changes: NodeChangeset<FlowNode | FlowPanel>): { selected: string[]; not: string[] } {
    const before = this.part.nodes;
    const nodes = changes.applyTo(before as (FlowNode | FlowPanel)[]).filter((node) => node.type === 'node');
    const selected: string[] = [];
    const not: string[] = [];
    let moved = false;
    for (const [index, node] of nodes.entries()) {
      const old = before[index];
      const at = this.input.links.index.get(node.id);
      if (node === old || at === undefined) continue;
      if (node.selected !== old?.selected) (node.selected ? selected : not).push(node.id);
      if (old?.dragging && !node.dragging) {
        // The last change comes after the end of the drag. The positions of the application count then.
        this.cache[at] = undefined;
        continue;
      }
      const box = this.boxes[at];
      if (box && (box.x !== node.position.x || box.y !== node.position.y)) {
        moved = true;
        this.boxes[at] = { ...box, ...node.position };
      }
      this.cache[at] = { ...node, selected: this.input.selected.has(node.id) };
    }
    if (moved) {
      this.setPanels();
      this.lines = null;
      this.mapImage = null;
    }
    this.show({
      ...this.part,
      panels: moved ? this.followPanels() : this.part.panels,
      nodes: this.all(nodes.flatMap(({ id }) => this.input.links.index.get(id) ?? [])),
      edges: moved ? this.follow() : this.part.edges,
    });
    this.paint();
    return { selected, not };
  }

  /** New edges only for the nodes that moved. */
  private follow(): FlowEdge[] {
    const { lines } = this.input.links;
    return this.part.edges.map((edge) => this.edge(lines.get(edge.id) ?? -1));
  }

  private followPanels(): FlowPanel[] {
    const { groups } = this.input;
    const places = new Map(groups.map(({ id }, at) => [panelId(id), at]));
    return this.part.panels.flatMap(({ id }) => {
      const at = places.get(id) ?? -1;
      const panel = this.panels[at];
      return panel ? [this.panel(panel)] : [];
    });
  }

  /** The place of a node for the application. */
  position(at: number): GraphPoint {
    const { x = 0, y = 0, width = 0 } = this.boxes[at] ?? {};
    return { x: Math.round(this.input.rtl ? -x - width : x), y: Math.round(y) };
  }

  move(at: number, x: number, y: number): void {
    const box = this.boxes[at];
    if (!box) return;
    this.boxes[at] = { ...box, x, y };
    this.cache[at] = undefined;
  }

  hit(point: GraphPoint): number {
    const x = (point.x - this.view.x) / this.view.k;
    const y = (point.y - this.view.y) / this.view.k;
    return this.boxes.findLastIndex(
      (box) => x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height,
    );
  }

  // --- the keyboard

  /** Moves the focus, also to a node that is not in the page yet. Returns the view that shows it. */
  focus(at: number): View | null {
    const node = this.input.nodes[at];
    const box = this.boxes[at];
    if (!node || !box) return null;
    this.setTab(at);
    this.wanted = node.id;
    this.update(this.view, true);
    return this.reveal(box);
  }

  /** True one time, for the node that must get the focus. */
  arrive(id: string): boolean {
    if (this.wanted !== id) return false;
    this.wanted = null;
    return true;
  }

  /** The user went to a node with the pointer or the Tab key. */
  enter(at: number): void {
    if (at === this.tab) return;
    this.setTab(at);
    const { index } = this.input.links;
    this.show({ ...this.part, nodes: this.all(this.part.nodes.flatMap(({ id }) => index.get(id) ?? [])) });
  }

  private setTab(at: number): void {
    if (at === this.tab) return;
    this.cache[this.tab] = undefined;
    this.cache[at] = undefined;
    this.tab = at;
  }

  reveal({ x, y, width, height }: Box): View | null {
    const { view } = this;
    if (view.k < small) {
      return { k: 1, x: this.width / 2 - x - width / 2, y: this.height / 2 - y - height / 2 };
    }
    const space = 40;
    const shift = (start: number, size: number, all: number): number => {
      if (start < space) return space - start;
      return start + size > all - space ? Math.max(space, all - space - size) - start : 0;
    };
    const dx = shift(x * view.k + view.x, width * view.k, this.width);
    const dy = shift(y * view.k + view.y, height * view.k, this.height);
    return dx === 0 && dy === 0 ? null : { ...view, x: view.x + dx, y: view.y + dy };
  }

  /** The node in this direction: along an edge first, then the nearest one beside it. */
  next(at: number, dx: number, dy: number): number {
    const { links } = this.input.links;
    const place = (index: number): readonly [number, number] => {
      const { x = 0, y = 0, width = 0, height = 0 } = this.boxes[index] ?? {};
      return placeOf(this.flow, { x: x + width / 2, y: y + height / 2 });
    };
    const [u, v] = placeOf(this.flow, { x: dx, y: dy });
    const here = place(at);
    // A connection to a group goes to its nodes.
    const sources = (this.into[at] ?? []).flatMap((line) => this.members(links[line]?.from ?? -1));
    const targets = (this.out[at] ?? []).flatMap((line) => this.members(links[line]?.to ?? -1));
    const near = (list: readonly number[], far: (place: readonly [number, number]) => number): number => {
      let best = -1;
      let least = Infinity;
      for (const index of list) {
        const size = index === at ? Infinity : far(place(index));
        if (size < least) [best, least] = [index, size];
      }
      return best;
    };
    if (u !== 0) {
      const linked = near(u > 0 ? targets : sources, (other) => Math.abs(other[1] - here[1]));
      if (linked >= 0) return linked;
      return near([...this.boxes.keys()], (other) =>
        Math.sign(other[0] - here[0]) === u
          ? Math.abs(other[0] - here[0]) + Math.abs(other[1] - here[1]) * 3
          : Infinity,
      );
    }
    const beside = (other: readonly [number, number]): number =>
      Math.sign(other[1] - here[1]) === v
        ? Math.abs(other[1] - here[1]) + Math.abs(other[0] - here[0]) * 3
        : Infinity;
    const family = [
      ...sources.flatMap((node) =>
        (this.out[node] ?? []).flatMap((line) => this.members(links[line]?.to ?? -1)),
      ),
      ...targets.flatMap((node) =>
        (this.into[node] ?? []).flatMap((line) => this.members(links[line]?.from ?? -1)),
      ),
    ];
    const relative = near(family, beside);
    return relative >= 0 ? relative : near([...this.boxes.keys()], beside);
  }

  // --- the canvas

  /** Draws again with new colors. */
  repaint(): void {
    this.palette = null;
    this.mapImage = null;
    this.paint();
  }

  paint(): void {
    if (this.frame !== 0) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      const covered = this.tiny || this.covering;
      if (this.cover) {
        if (this.cover.hidden === covered) this.cover.hidden = !covered;
        if (covered) this.paintAll(this.cover);
      }
      if (this.map) this.paintMap(this.map);
    });
  }

  private colors(): Colors {
    this.palette ??= this.readColors();
    return this.palette;
  }

  private readColors(): Colors {
    const probes = [...(this.probes?.children ?? [])];
    const read = (
      index: number,
      name: 'color' | 'backgroundColor' | 'borderTopColor' | 'outlineColor',
    ): string => {
      const element = probes[index];
      return element ? getComputedStyle(element)[name] : '#888';
    };
    const marks = tones.map((_, index) => {
      const mark = probes[index]?.firstElementChild;
      const style = mark ? getComputedStyle(mark) : null;
      return {
        fill: style?.backgroundColor ?? '#888',
        ring: style?.borderTopColor ?? '#888',
        width: Number.parseFloat(style?.borderTopWidth ?? '0') || 0,
      };
    });
    // They come after the tones, in live.tsx.
    const [open, text, ground] = [tones.length, tones.length + 1, tones.length + 2];
    const main = this.probes ? getComputedStyle(this.probes) : null;
    return {
      lines: new Map([
        ['open', read(open, 'color')],
        ...tones.map((tone, index) => [tone, read(index, 'color')] as const),
      ]),
      marks,
      focus: read(text, 'borderTopColor'),
      card: read(text, 'backgroundColor'),
      ink: read(text, 'color'),
      dim: read(text, 'outlineColor'),
      panel: read(ground, 'backgroundColor'),
      canvas: read(ground, 'color'),
      limit: read(ground, 'borderTopColor'),
      font: main?.fontFamily ?? 'sans-serif',
      metro: main?.getPropertyValue('--nd-graph-metro').trim() !== 'none',
      width: Number.parseFloat(main?.getPropertyValue('--nd-graph-width') ?? '2') || 2,
    };
  }

  private begin(canvas: HTMLCanvasElement, width: number, height: number): CanvasRenderingContext2D | null {
    const ratio = window.devicePixelRatio;
    const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)];
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      canvas.style.width = `${String(width)}px`;
      canvas.style.height = `${String(height)}px`;
    }
    const context = canvas.getContext('2d');
    context?.setTransform(1, 0, 0, 1, 0, 0);
    context?.clearRect(0, 0, w, h);
    return context;
  }

  /** The lines of the complete graph by color, in parts, because one very long path is slow. */
  private paths(metro: boolean): Map<string, Path2D[]> {
    if (this.lines) return this.lines;
    const texts = new Map<string, string[]>();
    for (const link of this.input.links.links) {
      const { edge, from, to } = link;
      const [source, target] = [this.end(from), this.end(to)];
      if (!source || !target) continue;
      const { line } = edgeShape(metro ? 'metro' : 'curve', this.flow, source, target, this.way(link));
      const key = edge.open ? 'open' : (toneOf(edge.tone) ?? '');
      const list = texts.get(key) ?? [];
      list.push(line);
      texts.set(key, list);
    }
    const size = 64;
    this.lines = new Map(
      [...texts].map(([key, list]) => [
        key,
        Array.from(
          { length: Math.ceil(list.length / size) },
          (_, part) => new Path2D(list.slice(part * size, (part + 1) * size).join('')),
        ),
      ]),
    );
    return this.lines;
  }

  private metro: boolean | null = null;

  private paintAll(canvas: HTMLCanvasElement): void {
    const context = this.begin(canvas, this.width, this.height);
    if (!context) return;
    const { x, y, k } = this.view;
    const ratio = window.devicePixelRatio;
    const colors = this.colors();
    if (this.metro !== colors.metro) this.lines = null;
    this.metro = colors.metro;
    context.setTransform(k * ratio, 0, 0, k * ratio, x * ratio, y * ratio);
    this.paintPanels(context, colors);
    // A line of less than half a pixel is not visible.
    context.lineWidth = Math.max(colors.width, 0.6 / k);
    context.lineJoin = 'round';
    for (const [key, parts] of this.paths(colors.metro)) {
      context.strokeStyle = colors.lines.get(key) ?? '#888';
      for (const part of parts) context.stroke(part);
    }

    const shown: number[] = [];
    const [left, top] = [-x / k, -y / k];
    const [right, bottom] = [left + this.width / k, top + this.height / k];
    for (const [at, box] of this.boxes.entries())
      if (box.x + box.width > left && box.x < right && box.y + box.height > top && box.y < bottom)
        shown.push(at);

    const text = k > 0.22;
    for (const [index, tone] of tones.entries()) {
      const mark = colors.marks[index];
      if (!mark) continue;
      const list = shown.filter((at) => (toneOf(this.input.nodes[at]?.tone) ?? '') === tone);
      if (!colors.metro) {
        context.fillStyle = colors.card;
        for (const at of list) this.rect(context, at);
      }
      context.beginPath();
      for (const at of list) {
        const [cx, cy, r] = this.mark(at, colors.metro);
        context.moveTo(cx + r, cy);
        context.arc(cx, cy, r, 0, 7);
      }
      context.fillStyle = mark.fill;
      context.fill();
      if (mark.width > 0) {
        context.strokeStyle = mark.ring;
        context.lineWidth = Math.max(mark.width, 0.8 / k);
        context.stroke();
      }
    }

    if (text) {
      this.paintTitles(context, colors);
      this.paintText(context, shown, colors);
    }
    context.strokeStyle = colors.focus;
    context.lineWidth = 2 / k;
    for (const at of shown) {
      const box = this.boxes[at];
      if (box && this.input.selected.has(this.input.nodes[at]?.id ?? ''))
        context.strokeRect(box.x, box.y, box.width, box.height);
    }
  }

  private paintPanels(context: CanvasRenderingContext2D, colors: Colors): void {
    context.lineWidth = Math.max(1, 0.6 / this.view.k);
    for (const { x, y, width, height, level } of this.shownPanels().toSorted((a, b) => a.level - b.level)) {
      context.fillStyle = level % 2 === 1 ? colors.panel : colors.canvas;
      context.strokeStyle = colors.limit;
      context.fillRect(x, y, width, height);
      context.strokeRect(x, y, width, height);
    }
  }

  private paintTitles(context: CanvasRenderingContext2D, colors: Colors): void {
    const end = this.input.rtl !== isVertical(this.input.direction);
    context.fillStyle = colors.dim;
    context.textAlign = end ? 'right' : 'left';
    context.font = `650 ${String(labelLetter)}px ${colors.font}`;
    for (const { x, y, width, title } of this.shownPanels())
      for (const [at, line] of title.entries())
        context.fillText(line, end ? x + width - 12 : x + 12, y + 6 + (at + 1) * lineHeight);
  }

  private rect(context: CanvasRenderingContext2D, at: number): void {
    const box = this.boxes[at];
    if (box) context.fillRect(box.x, box.y, box.width, box.height);
  }

  /** The centre and the radius of a dot or a station. */
  private mark(at: number, metro: boolean): readonly [number, number, number] {
    const { x = 0, y = 0, width = 0, height = 0 } = this.boxes[at] ?? {};
    const { rtl, direction } = this.input;
    const start = metro ? station / 2 : 15.5;
    const centre = metro && !isVertical(direction);
    return [
      centre ? x + width / 2 : rtl ? x + width - start : x + start,
      y + height / 2,
      metro ? station / 2 - 2.5 : 4.5,
    ];
  }

  private paintText(context: CanvasRenderingContext2D, shown: readonly number[], colors: Colors): void {
    const { rtl, direction } = this.input;
    const centre = colors.metro && !isVertical(direction);
    context.direction = rtl ? 'rtl' : 'ltr';
    context.textAlign = centre ? 'center' : 'start';
    const inset = colors.metro ? station + 8 : 28;
    for (const isDetail of [false, true]) {
      context.fillStyle = isDetail ? colors.dim : colors.ink;
      context.font = isDetail ? `11.5px ${colors.font}` : `650 13px ${colors.font}`;
      for (const at of shown) {
        const { x = 0, y = 0, width = 0, height = 0 } = this.boxes[at] ?? {};
        const node = this.input.nodes[at];
        if (!node || (isDetail && node.detail === undefined)) continue;
        const names = nameLines(node.label, node.detail !== undefined, node.size);
        const place = centre ? x + width / 2 : rtl ? x + width - inset : x + inset;
        // The names are above a station, or in the middle of a card with the detail below them.
        const all = names.length + (node.detail === undefined ? 0 : 1);
        const first = centre
          ? height / 2 - 17 - (names.length - 1) * lineHeight
          : height / 2 - all * 7.5 + 11;
        const lines = isDetail ? [node.detail ?? ''] : names;
        const down = isDetail ? (centre ? height / 2 + 25 : first + names.length * lineHeight) : first;
        for (const [line, text] of lines.entries())
          context.fillText(text, place, y + down + line * lineHeight, width);
      }
    }
  }

  /** The minimap keeps the nodes in an image, so a movement only draws the frame again. */
  private paintMap(canvas: HTMLCanvasElement): void {
    const { width, height } = this.mapSize;
    if (width === 0) return;
    const context = this.begin(canvas, width, height);
    if (!context) return;
    const ratio = window.devicePixelRatio;
    const { k, x, y } = this.mapView(width, height);
    if (!this.mapImage) {
      this.mapImage = document.createElement('canvas');
      const image = this.begin(this.mapImage, width, height);
      const colors = this.colors();
      this.mapColor = colors.focus;
      image?.setTransform(k * ratio, 0, 0, k * ratio, x * ratio, y * ratio);
      if (image)
        for (const [at, node] of this.input.nodes.entries()) {
          const mark = colors.marks[tones.indexOf(toneOf(node.tone) ?? '')];
          image.fillStyle = (mark && mark.width > 0 ? mark.ring : mark?.fill) ?? '#888';
          this.rect(image, at);
        }
    }
    context.drawImage(this.mapImage, 0, 0);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.strokeStyle = this.mapColor;
    context.lineWidth = 1.5;
    const { view } = this;
    context.strokeRect(
      (-view.x / view.k) * k + x,
      (-view.y / view.k) * k + y,
      (this.width / view.k) * k,
      (this.height / view.k) * k,
    );
  }

  private mapView(width: number, height: number): View {
    const { bounds } = this;
    const k = Math.min(width / bounds.width, height / bounds.height);
    return {
      k,
      x: (width - bounds.width * k) / 2 - bounds.x * k,
      y: (height - bounds.height * k) / 2 - bounds.y * k,
    };
  }

  /** The view with this point of the minimap in its middle. */
  jump(point: GraphPoint, width: number, height: number): View {
    const map = this.mapView(width, height);
    const { k } = this.view;
    return {
      k,
      x: this.width / 2 - ((point.x - map.x) / map.k) * k,
      y: this.height / 2 - ((point.y - map.y) / map.k) * k,
    };
  }
}

type Side = 'left' | 'right' | 'top' | 'bottom';

/** The sides where a line comes in and goes out. */
export const sides: Record<Flow, readonly [Side, Side]> = {
  right: ['left', 'right'],
  left: ['right', 'left'],
  down: ['top', 'bottom'],
  'down-rtl': ['top', 'bottom'],
  up: ['bottom', 'top'],
  'up-rtl': ['bottom', 'top'],
};

/** React Flow has the panels and the nodes in one list, so a panel needs an id of its own. */
function panelId(id: string): string {
  return `group ${id}`;
}

interface PortBox {
  type: 'source' | 'target';
  position: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Colors {
  lines: ReadonlyMap<string, string>;
  marks: readonly { fill: string; ring: string; width: number }[];
  focus: string;
  card: string;
  ink: string;
  dim: string;
  /** The two colors of the panels, and the line around them. */
  panel: string;
  canvas: string;
  limit: string;
  font: string;
  metro: boolean;
  width: number;
}
