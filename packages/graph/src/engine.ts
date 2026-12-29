// Between the data of the application and React Flow. React Flow gets only the nodes near the view. This
// file selects them, and draws a graph that is too small to read, and the minimap, on a canvas.
import type { Edge, Node, NodeChangeset } from '@xyflow/react';
import type { Links } from './data.ts';
import {
  boundsOf,
  boxOf,
  edgeShapes,
  fitView,
  flowOf,
  placeOf,
  readable,
  station,
  type Box,
  type Flow,
  type View,
} from './geometry.ts';
import type { GraphDirection, GraphEdge, GraphNode, GraphPoint } from './types.ts';

export type FlowNode = Node<{ node: GraphNode; tab: boolean; used: readonly [boolean, boolean] }, 'node'>;
export type FlowEdge = Edge<{ source: Box; target: Box; via: readonly GraphPoint[] }, 'edge'>;

export interface Input {
  nodes: readonly GraphNode[];
  links: Links;
  direction: GraphDirection;
  rtl: boolean;
  /** The height at the bottom that has the buttons. */
  foot: number;
  selected: ReadonlySet<string>;
  selectedEdges: ReadonlySet<string>;
}

export interface Part {
  nodes: FlowNode[];
  edges: FlowEdge[];
  /** The nodes in the view, for the list of a large graph. */
  shown: readonly number[];
  /** The canvas covers the nodes, because they are too small, or because they are not all there yet. */
  cover: boolean;
}

export const minZoom = 0.02;
export const maxZoom = 2.5;
/** Below this zoom, nobody can read a node. */
const small = 0.4;
/** The part of the view that is ready on each side. */
const margin = 0.25;
/** The number of nodes to add in one frame when the canvas goes away. */
const group = 60;

/** The order of the probes that the canvas reads its colors from. A node without a state is the first. */
export const tones = ['', 'neutral', 'info', 'success', 'warning', 'danger'] as const;

export class GraphEngine {
  input: Input;
  flow: Flow = 'right';
  bounds: Box = boundsOf([]);
  view: View = { x: 0, y: 0, k: 1 };
  width = 0;
  height = 0;
  /** The one node that the Tab key goes to. */
  tab = 0;
  part: Part = { nodes: [], edges: [], shown: [], cover: false };
  boxes: Box[] = [];
  /** The connections of each node. */
  out: number[][] = [];
  into: number[][] = [];

  /** The node gets the focus when it is in the page. */
  private wanted: string | null = null;
  private listeners = new Set<() => void>();
  private cache: (FlowNode | undefined)[] = [];
  private window = { left: 0, top: 0, right: 0, bottom: 0, k: 0 };
  private tiny = false;
  /** There is new data. */
  private stale = true;
  private filling = 0;
  private frame = 0;
  private lines: Map<string, Path2D[]> | null = null;
  private map: HTMLCanvasElement | null = null;
  private mapImage: HTMLCanvasElement | null = null;
  private cover: HTMLCanvasElement | null = null;
  private probes: HTMLElement | null = null;

  constructor(input: Input) {
    this.input = input;
    this.load(input);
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

  attach(
    cover: HTMLCanvasElement | null,
    map: HTMLCanvasElement | null,
    probes: HTMLElement | null,
  ): () => void {
    this.cover = cover;
    this.map = map;
    this.probes = probes;
    this.mapImage = null;
    this.paint();
    return () => {
      cancelAnimationFrame(this.frame);
      cancelAnimationFrame(this.filling);
      this.frame = this.filling = 0;
    };
  }

  /** Takes new data. The positions of the application replace the positions of a drag. */
  load(input: Input): void {
    const focused = this.input.nodes[this.tab]?.id;
    this.input = input;
    const { nodes, links, direction, rtl } = input;
    this.flow = flowOf(direction, rtl);
    this.boxes = nodes.map(boxOf);
    if (rtl) for (const box of this.boxes) box.x = -box.x - box.width;
    this.bounds = boundsOf(this.boxes);
    this.out = nodes.map(() => []);
    this.into = nodes.map(() => []);
    for (const [at, { from, to }] of links.links.entries()) {
      this.out[from]?.push(at);
      this.into[to]?.push(at);
    }
    const first = links.index.get(focused ?? '') ?? nodes.findIndex(({ id }) => input.selected.has(id));
    this.tab = Math.max(0, first);
    this.cache = [];
    this.lines = null;
    this.mapImage = null;
    this.stale = true;
  }

  /** Takes a new selection, and keeps the positions. */
  select(selected: ReadonlySet<string>, selectedEdges: ReadonlySet<string>): void {
    this.input = { ...this.input, selected, selectedEdges };
    this.update(this.view, true);
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
  }

  fit(least = 0): View {
    const space = { width: this.width, height: Math.max(1, this.height - this.input.foot) };
    const view = fitView(this.bounds, space, this.input.rtl, least);
    return { ...view, k: Math.max(minZoom, view.k) };
  }

  /** The first view. With a picture from the server, it is the same as the one of the picture. */
  first(picture: boolean, fit: boolean): View {
    if (picture || fit) return this.fit(picture ? readable : 0);
    const { x, y, width } = this.bounds;
    return { k: 1, x: this.input.rtl ? this.width - x - width : -x, y: -y };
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
        this.show({ nodes: node ? [node] : [], edges: [], shown: [], cover: true });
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
      const grow = this.tiny || this.filling > 0;
      this.tiny = false;
      this.collect(grow);
    }
    this.paint();
  }

  private inside({ x, y, width, height }: Box): boolean {
    const { left, top, right, bottom } = this.window;
    return x + width > left && x < right && y + height > top && y < bottom;
  }

  private collect(grow: boolean): void {
    const { links } = this.input.links;
    const shown: number[] = [];
    for (const [at, box] of this.boxes.entries()) if (this.inside(box)) shown.push(at);
    const need = new Set(shown);
    if (this.boxes.length > 0) need.add(this.tab);
    const lines: number[] = [];
    for (const [at, { from, to, edge }] of links.entries()) {
      const [a, b] = [this.boxes[from], this.boxes[to]];
      if (!a || !b) continue;
      const via = (edge.via ?? []).map((point) => {
        const { x, y } = this.mirror(point);
        return { x, y, width: 0, height: 0 };
      });
      const all = [a, b, ...via];
      const x = Math.min(...all.map((box) => box.x));
      const y = Math.min(...all.map((box) => box.y));
      const width = Math.max(...all.map((box) => box.x + box.width)) - x;
      const height = Math.max(...all.map((box) => box.y + box.height)) - y;
      if (!this.inside({ x, y, width, height })) continue;
      lines.push(at);
      // React Flow draws an edge only if it has both nodes.
      need.add(from).add(to);
    }
    this.stop();
    const nodes = [...need];
    if (!grow || nodes.length <= group) {
      this.show({ nodes: this.all(nodes), edges: lines.map((at) => this.edge(at)), shown, cover: false });
      return;
    }
    // Many nodes in one frame stop the movement. The canvas stays until all of them are there.
    let count = 0;
    const step = (): void => {
      count += group;
      const rest = Math.max(0, count - nodes.length) * 2;
      const done = count >= nodes.length && rest >= lines.length;
      this.filling = done ? 0 : requestAnimationFrame(step);
      this.show({
        nodes: this.all(nodes.slice(0, count)),
        edges: lines.slice(0, rest).map((at) => this.edge(at)),
        shown,
        cover: !done,
      });
      this.paint();
    };
    this.filling = requestAnimationFrame(step);
  }

  private stop(): void {
    cancelAnimationFrame(this.filling);
    this.filling = 0;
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
    const down = this.input.direction === 'down';
    const ends = { right: ['left', 'right'], left: ['right', 'left'], down: ['top', 'bottom'] } as const;
    const [start, end] = ends[this.flow === 'down-rtl' ? 'down' : this.flow];
    const port = (side: 'left' | 'right' | 'top' | 'bottom', type: 'source' | 'target'): PortBox => ({
      type,
      position: side,
      x: down ? width / 2 - 12 : side === 'left' ? -12 : width - 12,
      y: down ? (side === 'top' ? -12 : height - 12) : height / 2 - 12,
      width: 24,
      height: 24,
    });
    const next: FlowNode = {
      ...old,
      id: node.id,
      type: 'node',
      position: { x, y },
      width,
      height,
      measured: { width, height },
      selected,
      zIndex: 2,
      data: {
        node,
        tab,
        used: [(this.into[at]?.length ?? 0) > 0, (this.out[at]?.length ?? 0) > 0],
      },
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the sides are the values of the enum
      handles: [port(start, 'target'), port(end, 'source')] as unknown as NonNullable<FlowNode['handles']>,
    };
    this.cache[at] = next;
    return next;
  }

  private edge(at: number): FlowEdge {
    const link = this.input.links.links[at];
    const [source, target] = [this.boxes[link?.from ?? -1], this.boxes[link?.to ?? -1]];
    if (!link || !source || !target) throw new Error('The edge has no node.');
    return {
      id: link.id,
      type: 'edge',
      // A line without a text must not cover a text.
      zIndex: link.edge.label ? 1 : 0,
      source: link.edge.from,
      target: link.edge.to,
      selected: this.input.selectedEdges.has(link.id),
      data: { source, target, via: (link.edge.via ?? []).map((point) => this.mirror(point)) },
    };
  }

  // --- changes from React Flow

  /** A drag changes the positions here. The application gets them at the end. */
  change(changes: NodeChangeset<FlowNode>): { selected: string[]; not: string[] } {
    const before = this.part.nodes;
    const nodes = changes.applyTo(before);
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
      this.lines = null;
      this.mapImage = null;
    }
    this.show({
      ...this.part,
      nodes: this.all(nodes.flatMap(({ id }) => this.input.links.index.get(id) ?? [])),
      edges: moved ? this.follow() : this.part.edges,
    });
    this.paint();
    return { selected, not };
  }

  /** New edges only for the nodes that moved. */
  private follow(): FlowEdge[] {
    const { index, lines } = this.input.links;
    return this.part.edges.map((edge) => {
      const source = this.boxes[index.get(edge.source) ?? -1];
      const target = this.boxes[index.get(edge.target) ?? -1];
      const at = lines.get(edge.id);
      if (at === undefined || (edge.data?.source === source && edge.data?.target === target)) return edge;
      return this.edge(at);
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
    const sources = (this.into[at] ?? []).flatMap((line) => links[line]?.from ?? []);
    const targets = (this.out[at] ?? []).flatMap((line) => links[line]?.to ?? []);
    const near = (list: readonly number[], far: (place: readonly [number, number]) => number): number => {
      let best = -1;
      let least = Infinity;
      for (const index of list) {
        const size = index === at ? Infinity : far(place(index));
        if (size < least) [best, least] = [index, size];
      }
      return best;
    };
    if (u !== 0) return near(u > 0 ? targets : sources, (other) => Math.abs(other[1] - here[1]));
    const beside = (other: readonly [number, number]): number =>
      Math.sign(other[1] - here[1]) === v
        ? Math.abs(other[1] - here[1]) + Math.abs(other[0] - here[0]) * 3
        : Infinity;
    const family = [
      ...sources.flatMap((node) => (this.out[node] ?? []).flatMap((line) => links[line]?.to ?? [])),
      ...targets.flatMap((node) => (this.into[node] ?? []).flatMap((line) => links[line]?.from ?? [])),
    ];
    const relative = near(family, beside);
    return relative >= 0 ? relative : near([...this.boxes.keys()], beside);
  }

  // --- the canvas

  /** Draws again with new colors. */
  repaint(): void {
    this.mapImage = null;
    this.paint();
  }

  paint(): void {
    if (this.frame !== 0) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      const covered = this.tiny || this.filling > 0;
      if (this.cover) {
        this.cover.hidden = !covered;
        if (covered) this.paintAll(this.cover);
      }
      if (this.map) this.paintMap(this.map);
    });
  }

  private colors(): Colors {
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
    const main = this.probes ? getComputedStyle(this.probes) : null;
    return {
      lines: new Map([
        ['open', read(6, 'color')],
        ...tones.map((tone, index) => [tone, read(index, 'color')] as const),
      ]),
      marks,
      focus: read(7, 'borderTopColor'),
      card: read(7, 'backgroundColor'),
      ink: read(7, 'color'),
      dim: read(7, 'outlineColor'),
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
    for (const { edge, from, to } of this.input.links.links) {
      const [source, target] = [this.boxes[from], this.boxes[to]];
      if (!source || !target) continue;
      const via = (edge.via ?? []).map((point) => this.mirror(point));
      const shapes = edgeShapes(this.flow, source, target, undefined, via);
      const key = edge.open ? 'open' : (edge.tone ?? '');
      const list = texts.get(key) ?? [];
      list.push(metro ? shapes.metro.line : shapes.curve.line);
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
      const list = shown.filter((at) => (this.input.nodes[at]?.tone ?? '') === tone);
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

    if (text) this.paintText(context, shown, colors);
    context.strokeStyle = colors.focus;
    context.lineWidth = 2 / k;
    for (const at of shown) {
      const box = this.boxes[at];
      if (box && this.input.selected.has(this.input.nodes[at]?.id ?? ''))
        context.strokeRect(box.x, box.y, box.width, box.height);
    }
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
    const centre = metro && direction === 'right';
    return [
      centre ? x + width / 2 : rtl ? x + width - start : x + start,
      y + height / 2,
      metro ? station / 2 - 2.5 : 4.5,
    ];
  }

  private paintText(context: CanvasRenderingContext2D, shown: readonly number[], colors: Colors): void {
    const { rtl, direction } = this.input;
    const centre = colors.metro && direction === 'right';
    context.direction = rtl ? 'rtl' : 'ltr';
    context.textAlign = centre ? 'center' : 'start';
    const inset = colors.metro ? station + 8 : 28;
    for (const detail of [false, true]) {
      context.fillStyle = detail ? colors.dim : colors.ink;
      context.font = detail ? `11.5px ${colors.font}` : `650 13px ${colors.font}`;
      for (const at of shown) {
        const { x = 0, y = 0, width = 0, height = 0 } = this.boxes[at] ?? {};
        const node = this.input.nodes[at];
        const place = centre ? x + width / 2 : rtl ? x + width - inset : x + inset;
        const down = centre ? (detail ? height - 3 : 11) : height / 2 + (detail ? 11 : -4);
        context.fillText((detail ? node?.detail : node?.label) ?? '', place, y + down, width);
      }
    }
  }

  /** The minimap keeps the nodes in an image, so a movement only draws the frame again. */
  private paintMap(canvas: HTMLCanvasElement): void {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0) return;
    const context = this.begin(canvas, width, height);
    if (!context) return;
    const ratio = window.devicePixelRatio;
    const { k, x, y } = this.mapView(width, height);
    if (!this.mapImage) {
      this.mapImage = document.createElement('canvas');
      const image = this.begin(this.mapImage, width, height);
      const colors = this.colors();
      image?.setTransform(k * ratio, 0, 0, k * ratio, x * ratio, y * ratio);
      if (image)
        for (const [at, node] of this.input.nodes.entries()) {
          const mark = colors.marks[tones.indexOf(node.tone ?? '')];
          image.fillStyle = (mark && mark.width > 0 ? mark.ring : mark?.fill) ?? '#888';
          this.rect(image, at);
        }
    }
    context.drawImage(this.mapImage, 0, 0);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const probe = this.probes?.children[7];
    context.strokeStyle = probe ? getComputedStyle(probe).borderTopColor : '#888';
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
  font: string;
  metro: boolean;
  width: number;
}
