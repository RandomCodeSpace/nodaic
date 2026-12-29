// The own engine: state and input without React. React only gets the window of visible ids.
import type { GEdge, Scene, View } from './scene';
import type { EdgeStyle } from './paths';
import { MapPainter, paintEdges, paintLabels, paintOverview, sizeCanvas, visible, type Geometry } from './paint';

export type Options = { style: EdgeStyle; edges: 'svg' | 'canvas'; minZoom: number; maxZoom: number; overviewZoom: number; layer: boolean };
export type Window = { nodes: number[]; edges: number[]; overview: boolean };
type Point = { x: number; y: number };

const OVERSCAN = 0.25;

export class Engine {
  geo: Geometry;
  view: View;
  w = 0;
  h = 0;
  window: Window = { nodes: [], edges: [], overview: false };
  selNodes = new Set<number>();
  selEdges = new Set<number>();
  pending: { from: number; to: Point } | null = null;
  message = '';
  root!: HTMLElement;
  world!: HTMLElement;
  overlay!: HTMLCanvasElement;
  private map?: MapPainter;
  private rect = { x0: 0, y0: 0, x1: 0, y1: 0, k: 1 };
  private listeners = new Map<string, Set<() => void>>();
  private links: number[][];
  private frame = 0;
  private settle = 0;
  private pointers = new Map<number, Point>();
  private action: { type: 'pan' } | { type: 'node'; i: number; dx: number; dy: number; moved: boolean } | { type: 'link' } | null = null;

  constructor(public scene: Scene, view: View, public o: Options) {
    this.view = view;
    this.geo = { x: Float64Array.from(scene.nodes, (n) => n.x), y: Float64Array.from(scene.nodes, (n) => n.y) };
    this.links = scene.nodes.map(() => []);
    scene.edges.forEach((e, i) => { this.links[e.s]!.push(i); this.links[e.t]!.push(i); });
  }

  // --- subscriptions: 'window', 'state', 'n<i>', 'e<i>'
  on = (key: string, fn: () => void) => {
    let set = this.listeners.get(key);
    if (!set) this.listeners.set(key, (set = new Set()));
    set.add(fn);
    return () => {
      set.delete(fn);
      if (!set.size) this.listeners.delete(key);
    };
  };
  private emit(key: string) { this.listeners.get(key)?.forEach((fn) => fn()); }

  mount(root: HTMLElement, world: HTMLElement, overlay: HTMLCanvasElement, map: HTMLCanvasElement | null) {
    this.root = root;
    this.world = world;
    this.overlay = overlay;
    if (map) this.map = new MapPainter(map, this.scene, this.geo);
    const signal = new AbortController();
    const opt = { signal: signal.signal };
    root.addEventListener('wheel', this.wheel, { ...opt, passive: false });
    root.addEventListener('pointerdown', this.down, opt);
    window.addEventListener('pointermove', this.move, opt);
    window.addEventListener('pointerup', this.up, opt);
    window.addEventListener('pointercancel', this.up, opt);
    root.addEventListener('keydown', this.key, opt);
    root.addEventListener('dblclick', (e) => this.zoomAt(this.local(e), 2), opt);
    const size = new ResizeObserver(([entry]) => this.resize(entry!.contentRect.width, entry!.contentRect.height));
    size.observe(root);
    this.resize(root.clientWidth, root.clientHeight);
    return () => {
      signal.abort();
      size.disconnect();
      cancelAnimationFrame(this.frame);
      clearTimeout(this.settle);
    };
  }
  private resize(w: number, h: number) {
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    this.rect.k = 0;
    this.setView(this.view);
  }

  // --- viewport
  setView(v: View) {
    this.view = v;
    this.world.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.k})`;
    if (this.o.layer) {
      this.world.style.willChange = 'transform';
      clearTimeout(this.settle);
      this.settle = window.setTimeout(() => (this.world.style.willChange = ''), 200);
    }
    this.updateWindow(false);
    this.paint();
  }
  zoomAt(p: Point, factor: number) {
    const k = Math.min(this.o.maxZoom, Math.max(this.o.minZoom, this.view.k * factor));
    const r = k / this.view.k;
    this.setView({ k, x: p.x - (p.x - this.view.x) * r, y: p.y - (p.y - this.view.y) * r });
  }
  zoomCenter(factor: number) { this.zoomAt({ x: this.w / 2, y: this.h / 2 }, factor); }
  fit() {
    const b = this.scene.bounds;
    const k = Math.max(this.o.minZoom, Math.min(1, (this.w * 0.95) / b.w, (this.h * 0.95) / b.h));
    this.setView({ k, x: this.w / 2 - (b.x + b.w / 2) * k, y: this.h / 2 - (b.y + b.h / 2) * k });
  }
  private updateWindow(force: boolean) {
    const { x, y, k } = this.view;
    const v = { x0: -x / k, y0: -y / k, x1: (this.w - x) / k, y1: (this.h - y) / k };
    const overview = k < this.o.overviewZoom;
    const r = this.rect;
    if (overview) {
      if (!this.window.overview) {
        this.window = { nodes: [], edges: [], overview };
        this.emit('window');
      }
      return;
    }
    const inside = v.x0 >= r.x0 && v.y0 >= r.y0 && v.x1 <= r.x1 && v.y1 <= r.y1 && k < r.k * 2.5;
    if (!force && inside && !this.window.overview) return;
    const mx = (v.x1 - v.x0) * OVERSCAN;
    const my = (v.y1 - v.y0) * OVERSCAN;
    this.rect = { x0: v.x0 - mx, y0: v.y0 - my, x1: v.x1 + mx, y1: v.y1 + my, k };
    this.window = { ...visible(this.scene, this.geo, this.rect), overview };
    this.emit('window');
  }
  private paint() {
    this.frame ||= requestAnimationFrame(() => {
      this.frame = 0;
      const { overview, edges } = this.window;
      this.overlay.hidden = !overview && this.o.edges === 'svg';
      if (overview) paintOverview(this.overlay, this.scene, this.geo, this.view, this.w, this.h, this.o.style, this.selNodes, this.selEdges);
      else if (this.o.edges === 'canvas') this.paintLines(edges);
      this.map?.paint(this.view, this.w, this.h);
      this.root.dataset.painted = overview ? 'overview' : 'nodes';
    });
  }
  private paintLines(edges: number[]) {
    const dpr = devicePixelRatio;
    sizeCanvas(this.overlay, this.w, this.h, dpr);
    const ctx = this.overlay.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.overlay.width, this.overlay.height);
    const { x, y, k } = this.view;
    ctx.setTransform(k * dpr, 0, 0, k * dpr, x * dpr, y * dpr);
    paintEdges(ctx, this.scene, this.geo, this.o.style, k, edges, this.selEdges);
    paintLabels(ctx, this.scene, this.geo, edges);
  }

  // --- model changes
  moveNode(i: number, x: number, y: number) {
    this.geo.x[i] = x;
    this.geo.y[i] = y;
    this.emit(`n${i}`);
    for (const e of this.links[i]!) this.emit(`e${e}`);
    if (this.window.overview || this.o.edges === 'canvas') this.paint();
  }
  select(kind: 'n' | 'e' | null, i = 0, add = false) {
    const old = [...[...this.selNodes].map((n) => `n${n}`), ...[...this.selEdges].map((e) => `e${e}`)];
    if (!add) {
      this.selNodes.clear();
      this.selEdges.clear();
    }
    if (kind === 'n') this.selNodes.add(i);
    if (kind === 'e') this.selEdges.add(i);
    for (const key of new Set([...old, ...(kind ? [`${kind}${i}`] : [])])) this.emit(key);
    this.paint();
  }
  connect(s: number, t: number) {
    const i = this.scene.edges.length;
    const edge: GEdge = { id: `e${i}`, source: `n${s}`, target: `n${t}`, s, t };
    this.scene.edges.push(edge);
    this.links[s]!.push(i);
    this.links[t]!.push(i);
    this.say(`Connected ${this.scene.nodes[s]!.title} to ${this.scene.nodes[t]!.title}`);
    this.updateWindow(true);
    this.paint();
  }
  private say(text: string) {
    this.message = text;
    this.emit('state');
  }

  // --- input
  private local(e: { clientX: number; clientY: number }): Point {
    const r = this.root.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  private toWorld(p: Point): Point { return { x: (p.x - this.view.x) / this.view.k, y: (p.y - this.view.y) / this.view.k }; }
  private hitNode(p: Point) {
    const { x, y } = this.toWorld(p);
    for (let i = this.scene.nodes.length - 1; i >= 0; i--) {
      const n = this.scene.nodes[i]!;
      if (x >= this.geo.x[i]! && x <= this.geo.x[i]! + n.w && y >= this.geo.y[i]! && y <= this.geo.y[i]! + n.h) return i;
    }
    return -1;
  }
  private wheel = (e: WheelEvent) => {
    // The plain wheel belongs to the page. Pinch on a trackpad comes as ctrl + wheel.
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    this.zoomAt(this.local(e), 2 ** (-e.deltaY * (e.deltaMode === 1 ? 0.05 : e.deltaMode ? 1 : 0.002)));
  };
  private down = (e: PointerEvent) => {
    const target = e.target as Element;
    if (e.button > 0 || target.closest('button, input, a, .map')) return;
    const p = this.local(e);
    this.pointers.set(e.pointerId, p);
    if (this.pointers.size > 1) {
      this.action = { type: 'pan' };
      return;
    }
    const port = target.closest<HTMLElement>('.port.out');
    if (port) {
      this.pending = { from: Number(port.dataset.port), to: this.toWorld(p) };
      this.action = { type: 'link' };
      this.emit('state');
      return;
    }
    const el = target.closest<HTMLElement>('[data-node]');
    const i = el ? Number(el.dataset.node) : this.window.overview ? this.hitNode(p) : -1;
    if (i >= 0) {
      const at = this.toWorld(p);
      this.select('n', i, e.ctrlKey || e.metaKey);
      this.action = { type: 'node', i, dx: at.x - this.geo.x[i]!, dy: at.y - this.geo.y[i]!, moved: false };
      return;
    }
    const edge = target.closest<SVGElement>('[data-edge]');
    this.select(edge ? 'e' : null, Number(edge?.dataset.edge), e.ctrlKey || e.metaKey);
    this.action = { type: 'pan' };
  };
  private move = (e: PointerEvent) => {
    const last = this.pointers.get(e.pointerId);
    if (!last || !this.action) return;
    const p = this.local(e);
    this.pointers.set(e.pointerId, p);
    if (this.pointers.size === 2) {
      // Pinch: keep the point between the two fingers in its place.
      const other = [...this.pointers].find(([id]) => id !== e.pointerId)![1];
      const before = Math.hypot(last.x - other.x, last.y - other.y) || 1;
      const after = Math.hypot(p.x - other.x, p.y - other.y);
      this.setView({ ...this.view, x: this.view.x + (p.x - last.x) / 2, y: this.view.y + (p.y - last.y) / 2 });
      this.zoomAt({ x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 }, after / before);
    } else if (this.action.type === 'pan') {
      this.setView({ ...this.view, x: this.view.x + p.x - last.x, y: this.view.y + p.y - last.y });
    } else if (this.action.type === 'node') {
      const at = this.toWorld(p);
      this.action.moved = true;
      this.moveNode(this.action.i, at.x - this.action.dx, at.y - this.action.dy);
    } else {
      this.pending = { from: this.pending!.from, to: this.toWorld(p) };
      this.emit('state');
    }
  };
  private up = (e: PointerEvent) => {
    if (!this.pointers.delete(e.pointerId)) return;
    if (this.action?.type === 'link' && this.pending) {
      const t = this.hitNode(this.local(e));
      const from = this.pending.from;
      this.pending = null;
      if (t >= 0 && t !== from) this.connect(from, t);
      this.emit('state');
    }
    if (this.action?.type === 'node' && this.action.moved) this.map?.invalidate();
    if (!this.pointers.size) this.action = null;
  };
  private key = (e: KeyboardEvent) => {
    const el = (e.target as Element).closest<HTMLElement>('[data-node]');
    if (!el) return;
    const i = Number(el.dataset.node);
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (e.key === 'Enter' || e.key === ' ') this.select('n', i, e.ctrlKey);
    else if (e.key === 'Escape') this.select(null);
    else if (step && this.selNodes.has(i)) {
      const d = e.shiftKey ? 20 : 5;
      this.moveNode(i, this.geo.x[i]! + step[0]! * d, this.geo.y[i]! + step[1]! * d);
      this.map?.invalidate();
      this.paint();
      this.say(`Moved to ${Math.round(this.geo.x[i]!)}, ${Math.round(this.geo.y[i]!)}`);
    } else return;
    e.preventDefault();
  };
}
