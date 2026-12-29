// One deterministic scene for all variants.
export const STATUS = ['ok', 'busy', 'warn', 'off'] as const;
export type Status = (typeof STATUS)[number];
export type GNode = { id: string; x: number; y: number; w: number; h: number; title: string; sub: string; status: Status; load: number };
export type GEdge = { id: string; source: string; target: string; s: number; t: number; label?: string };
export type Scene = { nodes: GNode[]; edges: GEdge[]; bounds: { x: number; y: number; w: number; h: number } };
export type View = { x: number; y: number; k: number };

export const NODE_W = 180;
export const NODE_H = 64;
const GAP_X = 300;
const GAP_Y = 110;
const NAMES = ['Parser', 'Router', 'Store', 'Queue', 'Cache', 'Worker', 'Gateway', 'Index', 'Report', 'Mailer'];

function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeScene(count: number): Scene {
  const rnd = random(7);
  const rows = Math.max(5, Math.round(Math.sqrt(count * 1.6)));
  const nodes: GNode[] = [];
  for (let i = 0; i < count; i++) {
    const col = Math.floor(i / rows);
    const row = i % rows;
    nodes.push({
      id: `n${i}`,
      x: col * GAP_X,
      y: row * GAP_Y + (col % 2) * 40,
      w: NODE_W,
      h: NODE_H,
      title: `${NAMES[Math.floor(rnd() * NAMES.length)]} ${i}`,
      sub: `${Math.floor(rnd() * 900) + 10} items`,
      status: STATUS[Math.floor(rnd() * 4)]!,
      load: Math.floor(rnd() * 5),
    });
  }
  const edges: GEdge[] = [];
  const add = (s: number, t: number) => {
    const i = edges.length;
    const edge: GEdge = { id: `e${i}`, source: `n${s}`, target: `n${t}`, s, t };
    if (i % 5 === 0) edge.label = `step ${i}`;
    edges.push(edge);
  };
  for (let i = 0; i < count; i++) {
    const n = rnd() < 0.3 ? 2 : 1;
    for (let j = 0; j < n; j++) {
      const target = i + rows * (rnd() < 0.1 ? 2 : 1) + Math.floor(rnd() * 5) - 2;
      if (target < count && Math.floor(target / rows) > Math.floor(i / rows)) add(i, target);
    }
  }
  // The last column has no target, so fill up to 1.3 edges for each node.
  while (edges.length < Math.round(count * 1.3)) {
    const i = Math.floor(rnd() * (count - rows));
    const target = i + rows + Math.floor(rnd() * 7) - 3;
    if (target < count && Math.floor(target / rows) > Math.floor(i / rows)) add(i, target);
  }
  const cols = Math.ceil(count / rows);
  return { nodes, edges, bounds: { x: 0, y: 0, w: (cols - 1) * GAP_X + NODE_W, h: (rows - 1) * GAP_Y + 40 + NODE_H } };
}

export function centerView(s: Scene, w: number, h: number, k = 1): View {
  return { k, x: w / 2 - (s.bounds.x + s.bounds.w / 2) * k, y: h / 2 - (s.bounds.y + s.bounds.h / 2) * k };
}
export function fitView(s: Scene, w: number, h: number): View {
  return centerView(s, w, h, Math.min(1, (w * 0.95) / s.bounds.w, (h * 0.95) / s.bounds.h));
}
