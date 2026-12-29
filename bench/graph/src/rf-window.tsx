// Variant "rfw": React Flow gets only the nodes near the viewport. A small layer of our own
// selects them, and draws the overview and the minimap on a canvas.
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ReactFlow, ReactFlowProvider, useReactFlow, type Connection, type EdgeChangeset, type NodeChangeset, type Viewport } from '@xyflow/react';
import '@xyflow/react/dist/base.css';
import './rf.css';
import type { Scene, View } from './scene';
import type { EdgeStyle } from './paths';
import { MapPainter, paintOverview, visible, type Geometry } from './paint';
import { Tools, common, toRfEdge, toRfNode, type RfEdge, type RfNode } from './rf-parts';

const NONE = new Set<number>();
const OVERSCAN = 0.25;
type Win = { nodes: RfNode[]; edges: RfEdge[]; overview: boolean };

class Windowing {
  geo: Geometry;
  view: View;
  w = 0;
  h = 0;
  win: Win = { nodes: [], edges: [], overview: false };
  set: (w: Win) => void = () => {};
  canvas: HTMLCanvasElement | null = null;
  map: MapPainter | null = null;
  private rect = { x0: 0, y0: 0, x1: 0, y1: 0, k: 0 };
  private nodes = new Map<number, RfNode>();
  private frame = 0;
  private filling = 0;
  constructor(public scene: Scene, view: View, private style: EdgeStyle, private overviewZoom: number, private group: number) {
    this.view = view;
    this.geo = { x: Float64Array.from(scene.nodes, (n) => n.x), y: Float64Array.from(scene.nodes, (n) => n.y) };
  }
  update(view: View, force = false) {
    this.view = view;
    const { x, y, k } = view;
    const v = { x0: -x / k, y0: -y / k, x1: (this.w - x) / k, y1: (this.h - y) / k };
    const r = this.rect;
    if (k < this.overviewZoom) {
      this.stopFill();
      if (!this.win.overview) this.set((this.win = { nodes: [], edges: [], overview: true }));
    } else if (force || this.win.overview || v.x0 < r.x0 || v.y0 < r.y0 || v.x1 > r.x1 || v.y1 > r.y1 || k > r.k * 2.5) {
      const mx = (v.x1 - v.x0) * OVERSCAN;
      const my = (v.y1 - v.y0) * OVERSCAN;
      this.rect = { x0: v.x0 - mx, y0: v.y0 - my, x1: v.x1 + mx, y1: v.y1 + my, k };
      const ids = visible(this.scene, this.geo, this.rect);
      // An edge needs both of its nodes, also when one of them is outside.
      const need = new Set(ids.nodes);
      for (const e of ids.edges) need.add(this.scene.edges[e]!.s).add(this.scene.edges[e]!.t);
      const edges = ids.edges.map((i) => toRfEdge(this.scene.edges[i]!, this.style));
      if (this.group && (this.win.overview || this.filling)) this.fill([...need], edges);
      else this.set((this.win = { nodes: Array.from(need, (i) => this.node(i)), edges, overview: false }));
    }
    this.paint();
  }
  // From the overview to real nodes: add them in groups, one group in each frame. The canvas
  // stays on top until all are there, so that the user does not see a long frame.
  private fill(ids: number[], edges: RfEdge[]) {
    this.stopFill();
    let n = 0;
    const step = () => {
      n += this.group;
      const rest = Math.max(0, n - ids.length);
      const done = n >= ids.length && rest * 2 >= edges.length;
      this.filling = done ? 0 : requestAnimationFrame(step);
      this.set((this.win = { nodes: ids.slice(0, n).map((i) => this.node(i)), edges: edges.slice(0, rest * 2), overview: false }));
      this.paint();
    };
    this.filling = requestAnimationFrame(step);
    this.win = { ...this.win, overview: false };
  }
  private stopFill() {
    cancelAnimationFrame(this.filling);
    this.filling = 0;
  }
  private node(i: number) {
    let n = this.nodes.get(i);
    if (!n) this.nodes.set(i, (n = toRfNode(this.scene.nodes[i]!, this.geo.x[i], this.geo.y[i])));
    return n;
  }
  change(nodes: RfNode[]) {
    for (const n of nodes) {
      const i = Number(n.id.slice(1));
      this.nodes.set(i, n);
      this.geo.x[i] = n.position.x;
      this.geo.y[i] = n.position.y;
    }
    this.set((this.win = { ...this.win, nodes }));
  }
  paint() {
    this.frame ||= requestAnimationFrame(() => {
      this.frame = 0;
      const cover = this.win.overview || this.filling > 0;
      this.canvas!.hidden = !cover;
      if (cover) paintOverview(this.canvas!, this.scene, this.geo, this.view, this.w, this.h, this.style, NONE, NONE);
      this.map?.paint(this.view, this.w, this.h);
      this.canvas!.parentElement!.dataset.painted = cover ? 'overview' : 'nodes';
    });
  }
}

function Inner({ scene, view, style, overviewZoom, group, minimap }: { scene: Scene; view: View; style: EdgeStyle; overviewZoom: number; group: number; minimap: boolean }) {
  const [w] = useState(() => new Windowing(scene, view, style, overviewZoom, group));
  const [win, setWin] = useState(w.win);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const map = useRef<HTMLCanvasElement>(null);
  const flow = useReactFlow();
  useLayoutEffect(() => {
    w.set = setWin;
    w.canvas = canvas.current;
    if (map.current) w.map = new MapPainter(map.current, scene, w.geo);
    const size = new ResizeObserver(([e]) => {
      if (w.w === e!.contentRect.width && w.h === e!.contentRect.height) return;
      w.w = e!.contentRect.width;
      w.h = e!.contentRect.height;
      w.update(w.view, true);
    });
    w.w = box.current!.clientWidth;
    w.h = box.current!.clientHeight;
    w.update(view, true);
    size.observe(box.current!);
    return () => size.disconnect();
  }, [w, scene, view]);
  // React Flow ignores a pinch when a finger is on a node that can move. Handle that case here.
  useLayoutEffect(() => {
    const el = box.current!;
    const signal = new AbortController();
    const opt = { capture: true, passive: false, signal: signal.signal };
    let last: { d: number; x: number; y: number } | null = null;
    const read = (t: TouchList) => {
      const r = el.getBoundingClientRect();
      const [a, b] = [t[0]!, t[1]!];
      return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, x: (a.clientX + b.clientX) / 2 - r.left, y: (a.clientY + b.clientY) / 2 - r.top };
    };
    el.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 2 || ![...e.touches].some((t) => (t.target as Element).closest('.react-flow__node'))) return;
      last = read(e.touches);
      e.stopPropagation();
    }, opt);
    el.addEventListener('touchmove', (e) => {
      if (!last) return;
      e.stopPropagation();
      e.preventDefault();
      if (e.touches.length !== 2) return;
      const now = read(e.touches);
      const v = flow.getViewport();
      const zoom = Math.min(common.maxZoom, Math.max(common.minZoom, (v.zoom * now.d) / last.d));
      const f = zoom / v.zoom;
      void flow.setViewport({ zoom, x: now.x - (last.x - v.x) * f, y: now.y - (last.y - v.y) * f });
      last = now;
    }, opt);
    const end = (e: TouchEvent) => { if (e.touches.length < 2) last = null; };
    el.addEventListener('touchend', end, opt);
    el.addEventListener('touchcancel', end, opt);
    return () => signal.abort();
  }, [flow]);
  const onMove = useCallback((_: unknown, v: Viewport) => w.update({ x: v.x, y: v.y, k: v.zoom }), [w]);
  const onNodesChange = useCallback((c: NodeChangeset<RfNode>) => w.change(c.applyTo(w.win.nodes)), [w]);
  const onEdgesChange = useCallback((c: EdgeChangeset<RfEdge>) => w.set((w.win = { ...w.win, edges: c.applyTo(w.win.edges) })), [w]);
  const onConnect = useCallback((c: Connection) => {
    const e = { id: `e${scene.edges.length}`, source: c.source, target: c.target, s: Number(c.source.slice(1)), t: Number(c.target.slice(1)) };
    scene.edges.push(e);
    w.update(w.view, true);
  }, [w, scene]);
  const dragStop = useCallback(() => { w.map?.invalidate(); w.paint(); }, [w]);
  const fit = useCallback(() => {
    const b = scene.bounds;
    const k = Math.max(0.02, Math.min(1, (w.w * 0.95) / b.w, (w.h * 0.95) / b.h));
    void flow.setViewport({ zoom: k, x: w.w / 2 - (b.x + b.w / 2) * k, y: w.h / 2 - (b.y + b.h / 2) * k });
  }, [w, flow, scene]);
  const start = useMemo(() => ({ x: view.x, y: view.y, zoom: view.k }), [view]);
  return (
    <div ref={box} className="rfw">
      <ReactFlow {...common} nodes={win.nodes} edges={win.edges} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect} onMove={onMove} onNodeDragStop={dragStop} defaultViewport={start} aria-label="Graph">
        <Tools onFit={fit} />
      </ReactFlow>
      <canvas ref={canvas} className="overview" aria-hidden="true" />
      {minimap && <canvas ref={map} className="map" role="img" aria-label="Minimap" />}
    </div>
  );
}

export function RfWindowGraph(p: { scene: Scene; view: View; style: EdgeStyle; overviewZoom: number; group: number; minimap: boolean }) {
  return <ReactFlowProvider><Inner {...p} /></ReactFlowProvider>;
}
