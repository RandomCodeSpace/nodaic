// Canvas painter: the overview for small zoom, the edges, and the minimap.
import { trace, type EdgeStyle } from './paths';
import type { Scene, View, Status } from './scene';

const COLOR: Record<Status, string> = { ok: '#2e9e5b', busy: '#2459d6', warn: '#d98a12', off: '#9a958a' };
export type Geometry = { x: Float64Array; y: Float64Array };

export function sizeCanvas(c: HTMLCanvasElement, w: number, h: number, dpr: number) {
  const pw = Math.round(w * dpr);
  const ph = Math.round(h * dpr);
  if (c.width !== pw || c.height !== ph) {
    c.width = pw;
    c.height = ph;
    c.style.width = `${w}px`;
    c.style.height = `${h}px`;
  }
}

export function paintEdges(ctx: CanvasRenderingContext2D, s: Scene, g: Geometry, style: EdgeStyle, k: number, ids: ArrayLike<number>, selected?: Set<number>) {
  ctx.strokeStyle = style === 'metro' ? '#2459d6' : '#8f887a';
  ctx.lineWidth = Math.max(style === 'metro' ? 5 : 1.5, 0.5 / k);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < ids.length; i++) {
    const e = s.edges[ids[i]!]!;
    const a = s.nodes[e.s]!;
    const b = s.nodes[e.t]!;
    trace(ctx, style, g.x[e.s]! + a.w, g.y[e.s]! + a.h / 2, g.x[e.t]!, g.y[e.t]! + b.h / 2);
    // One very long path is slow to stroke, so stroke in parts.
    if (i % 64 === 63) {
      ctx.stroke();
      ctx.beginPath();
    }
  }
  ctx.stroke();
  if (selected?.size) {
    ctx.strokeStyle = '#d0342c';
    ctx.beginPath();
    for (const i of selected) {
      const e = s.edges[i]!;
      trace(ctx, style, g.x[e.s]! + s.nodes[e.s]!.w, g.y[e.s]! + s.nodes[e.s]!.h / 2, g.x[e.t]!, g.y[e.t]! + s.nodes[e.t]!.h / 2);
    }
    ctx.stroke();
  }
}

export function paintLabels(ctx: CanvasRenderingContext2D, s: Scene, g: Geometry, ids: ArrayLike<number>) {
  ctx.font = '11px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  for (let i = 0; i < ids.length; i++) {
    const e = s.edges[ids[i]!]!;
    if (!e.label) continue;
    const mx = (g.x[e.s]! + s.nodes[e.s]!.w + g.x[e.t]!) / 2;
    const my = (g.y[e.s]! + g.y[e.t]! + s.nodes[e.t]!.h) / 2;
    ctx.fillStyle = '#f7f4ee';
    ctx.fillRect(mx - 26, my - 9, 52, 18);
    ctx.fillStyle = '#4b463d';
    ctx.fillText(e.label, mx, my + 4);
  }
  ctx.textAlign = 'left';
}

export function paintNodes(ctx: CanvasRenderingContext2D, s: Scene, g: Geometry, k: number, ids: ArrayLike<number>, selected: Set<number>) {
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#d8d2c6';
  ctx.lineWidth = Math.max(1, 0.5 / k);
  for (let i = 0; i < ids.length; i++) {
    const n = ids[i]!;
    const { w, h } = s.nodes[n]!;
    ctx.fillRect(g.x[n]!, g.y[n]!, w, h);
    ctx.strokeRect(g.x[n]! + 0.5, g.y[n]! + 0.5, w - 1, h - 1);
  }
  for (const status of Object.keys(COLOR) as Status[]) {
    ctx.fillStyle = COLOR[status];
    for (let i = 0; i < ids.length; i++) {
      const n = ids[i]!;
      if (s.nodes[n]!.status === status) ctx.fillRect(g.x[n]! + 13, g.y[n]! + 26, 12, 12);
    }
  }
  if (k > 0.2) {
    ctx.fillStyle = '#22201c';
    ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
    for (let i = 0; i < ids.length; i++) ctx.fillText(s.nodes[ids[i]!]!.title, g.x[ids[i]!]! + 35, g.y[ids[i]!]! + 28);
    ctx.fillStyle = '#6d675c';
    ctx.font = '11px "Segoe UI", Arial, sans-serif';
    for (let i = 0; i < ids.length; i++) ctx.fillText(s.nodes[ids[i]!]!.sub, g.x[ids[i]!]! + 35, g.y[ids[i]!]! + 45);
  } else {
    // Text is not readable here. Bars with the mean colour of the text look the same.
    ctx.fillStyle = '#b9b6b0';
    for (let i = 0; i < ids.length; i++) {
      const n = ids[i]!;
      ctx.fillRect(g.x[n]! + 35, g.y[n]! + 18, 62, 10);
      ctx.fillRect(g.x[n]! + 35, g.y[n]! + 37, 46, 7);
    }
  }
  ctx.strokeStyle = '#2459d6';
  ctx.lineWidth = 3 / k;
  for (const n of selected) ctx.strokeRect(g.x[n]!, g.y[n]!, s.nodes[n]!.w, s.nodes[n]!.h);
}

export function visible(s: Scene, g: Geometry, r: { x0: number; y0: number; x1: number; y1: number }) {
  const nodes: number[] = [];
  const edges: number[] = [];
  s.nodes.forEach((n, i) => {
    if (g.x[i]! + n.w > r.x0 && g.x[i]! < r.x1 && g.y[i]! + n.h > r.y0 && g.y[i]! < r.y1) nodes.push(i);
  });
  s.edges.forEach((e, i) => {
    const xa = g.x[e.s]! + s.nodes[e.s]!.w;
    const xb = g.x[e.t]!;
    const ya = g.y[e.s]! + s.nodes[e.s]!.h / 2;
    const yb = g.y[e.t]! + s.nodes[e.t]!.h / 2;
    if (Math.max(xa, xb) > r.x0 && Math.min(xa, xb) < r.x1 && Math.max(ya, yb) > r.y0 - 10 && Math.min(ya, yb) < r.y1 + 10) edges.push(i);
  });
  return { nodes, edges };
}

export function paintOverview(c: HTMLCanvasElement, s: Scene, g: Geometry, v: View, w: number, h: number, style: EdgeStyle, selNodes: Set<number>, selEdges: Set<number>) {
  const dpr = devicePixelRatio;
  sizeCanvas(c, w, h, dpr);
  const ctx = c.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.setTransform(v.k * dpr, 0, 0, v.k * dpr, v.x * dpr, v.y * dpr);
  const ids = visible(s, g, { x0: -v.x / v.k, y0: -v.y / v.k, x1: (w - v.x) / v.k, y1: (h - v.y) / v.k });
  paintEdges(ctx, s, g, style, v.k, ids.edges, selEdges);
  if (v.k > 0.2) paintLabels(ctx, s, g, ids.edges);
  paintNodes(ctx, s, g, v.k, ids.nodes, selNodes);
}

// The minimap keeps the nodes in a bitmap. Pan and zoom only draw the frame again.
export class MapPainter {
  private base = document.createElement('canvas');
  private dirty = true;
  constructor(private c: HTMLCanvasElement, private s: Scene, private g: Geometry) {}
  invalidate() { this.dirty = true; }
  scale() { return Math.min(200 / this.s.bounds.w, 130 / this.s.bounds.h) * 0.92; }
  paint(v: View, w: number, h: number) {
    const dpr = devicePixelRatio;
    const k = this.scale();
    const ox = (200 - this.s.bounds.w * k) / 2;
    const oy = (130 - this.s.bounds.h * k) / 2;
    sizeCanvas(this.c, 200, 130, dpr);
    if (this.dirty) {
      this.dirty = false;
      this.base.width = this.c.width;
      this.base.height = this.c.height;
      const b = this.base.getContext('2d')!;
      b.setTransform(k * dpr, 0, 0, k * dpr, ox * dpr, oy * dpr);
      b.fillStyle = '#b9b2a3';
      this.s.nodes.forEach((n, i) => b.fillRect(this.g.x[i]!, this.g.y[i]!, n.w, n.h));
    }
    const ctx = this.c.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.c.width, this.c.height);
    ctx.drawImage(this.base, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.strokeStyle = '#2459d6';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(ox + (-v.x / v.k) * k, oy + (-v.y / v.k) * k, (w / v.k) * k, (h / v.k) * k);
  }
}
