// In-page part of the measurement. The same input events drive all variants.
import { createRoot, hydrateRoot } from 'react-dom/client';
import type { ReactNode } from 'react';
import { centerView, fitView, makeScene, type Scene, type View } from './scene';
import type { EdgeStyle } from './paths';

export type Params = { variant: string; count: number; view: View; scene: Scene; style: EdgeStyle; minimap: boolean; layer: boolean; get: (k: string, d: string) => string };

export function params(): Params {
  const q = new URLSearchParams(location.search);
  const get = (k: string, d: string) => q.get(k) ?? d;
  const count = Number(get('n', '50'));
  const scene = makeScene(count);
  const view = get('view', 'center') === 'fit' ? fitView(scene, 1280, 720) : centerView(scene, 1280, 720);
  return { variant: get('v', ''), count, scene, view, style: get('style', 'curve') as EdgeStyle, minimap: get('map', '1') === '1', layer: get('layer', '0') === '1', get };
}

const frame = () => new Promise<number>((r) => requestAnimationFrame(r));
const task = () => new Promise<void>((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });

export function setup(p: Params, node: ReactNode) {
  const stage = document.querySelector<HTMLElement>('.stage')!;
  if (p.layer) stage.classList.add('layer');
  const violations: string[] = [];
  document.addEventListener('securitypolicyviolation', (e) => violations.push(`${e.effectiveDirective} ${e.blockedURI}`));
  const tasks: number[] = [];
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => tasks.push(e.duration))).observe({ type: 'longtask' }); } catch { /* not in all browsers */ }

  // Ids that must be on the screen, from the scene and not from the variant.
  const inView = (v: View) => p.scene.nodes.filter((n) => (n.x + n.w) * v.k + v.x > 0 && n.x * v.k + v.x < 1280 && (n.y + n.h) * v.k + v.y > 0 && n.y * v.k + v.y < 720);
  const complete = (ids: string[]) => {
    if (stage.querySelector<HTMLElement>('[data-painted=overview]')) return true;
    const last = ids[ids.length - 1]!;
    const el = stage.querySelector(`[data-card="${last}"]`) ?? null;
    if (!el || getComputedStyle(el).visibility !== 'visible') return false;
    if (stage.querySelectorAll('[data-card]').length < ids.length) return false;
    return !!stage.querySelector('path.line') || !!stage.querySelector('[data-painted=nodes]');
  };

  async function mount() {
    const ids = inView(p.view).map((n) => n.id);
    tasks.length = 0;
    const t0 = performance.now();
    createRoot(stage).render(node);
    do await frame(); while (!complete(ids));
    await frame();
    await task();
    const t = performance.now() - t0;
    return { paint: t };
  }

  // Check of the picture: each expected node is at its correct position.
  function verify() {
    if (stage.querySelector('[data-painted=overview]')) return { mode: 'overview', expected: inView(p.view).length, wrong: 0 };
    const box = stage.getBoundingClientRect();
    const v = p.view;
    const list = inView(v);
    let wrong = 0;
    for (const n of list) {
      const r = stage.querySelector(`[data-card="${n.id}"]`)?.getBoundingClientRect();
      if (!r || Math.abs(r.left - box.left - n.x * v.k - v.x) > 1 || Math.abs(r.top - box.top - n.y * v.k - v.y) > 1 || Math.abs(r.width - n.w * v.k) > 1) wrong++;
    }
    return { mode: 'nodes', expected: list.length, wrong, cards: stage.querySelectorAll('[data-card]').length, lines: stage.querySelectorAll('path.line').length };
  }

  const send = (el: EventTarget, type: string, x: number, y: number, buttons: number) => {
    const init = { bubbles: true, cancelable: true, composed: true, view: window, clientX: x, clientY: y, button: type.endsWith('move') ? -1 : 0, buttons, pointerId: 1, pointerType: 'mouse', isPrimary: true };
    el.dispatchEvent(new PointerEvent(`pointer${type}`, init));
    el.dispatchEvent(new MouseEvent(`mouse${type}`, { ...init, button: 0 }));
  };

  async function record(ms: number, step: (t: number) => void) {
    tasks.length = 0;
    const times: number[] = [];
    await frame();
    const t0 = await frame();
    let last = t0;
    let work = 0;
    for (;;) {
      const now = await frame();
      times.push(now - last);
      last = now;
      const t = Math.min(1, (now - t0) / ms);
      const a = performance.now();
      step(t);
      work += performance.now() - a;
      if (t >= 1) break;
    }
    await frame();
    return { times, work, tasks: [...tasks] };
  }

  const emptyPoint = () => {
    // A point without a node, so that the drag moves the viewport.
    const pane = stage.querySelector('.react-flow__pane') ?? stage.querySelector('.ng-root');
    const r = stage.getBoundingClientRect();
    return { el: pane!, x: r.left + 640, y: r.top + 360 };
  };

  async function pan(ms = 3000) {
    const { el, x, y } = emptyPoint();
    const ax = Math.min(2400, p.scene.bounds.w * 0.4);
    const ay = Math.min(800, p.scene.bounds.h * 0.3);
    send(el, 'down', x, y, 1);
    const r = await record(ms, (t) => send(window, 'move', x - ax * Math.sin(Math.PI * t), y - ay * Math.sin(2 * Math.PI * t), 1));
    send(window, 'up', x, y, 0);
    return r;
  }
  const zoomNow = () => new DOMMatrix(getComputedStyle(stage.querySelector('.react-flow__viewport, .ng-world')!).transform).a;
  async function zoom(ms = 3000) {
    const { el, x, y } = emptyPoint();
    let k = 1;
    let least = 1;
    // On a Mac, React Flow multiplies a pinch by 10. The WebKit build says that it is a Mac.
    const unit = p.variant.startsWith('rf') && navigator.userAgent.includes('Mac') ? 0.02 : 0.002;
    return record(ms, (t) => {
      const next = 10 ** (-(1 - Math.cos(2 * Math.PI * t)) / 2);
      el.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, ctrlKey: true, deltaY: -Math.log2(next / k) / unit }));
      k = next;
      least = Math.min(least, zoomNow());
    }).then((r) => ({ ...r, least, end: zoomNow() }));
  }
  async function drag(ms = 3000) {
    const r = stage.getBoundingClientRect();
    const card = [...stage.querySelectorAll('[data-card]')].map((c) => ({ c, b: c.getBoundingClientRect() })).sort((a, b) => Math.hypot(a.b.x - r.x - 550, a.b.y - r.y - 330) - Math.hypot(b.b.x - r.x - 550, b.b.y - r.y - 330))[0]!;
    const x = card.b.x + 90;
    const y = card.b.y + 32;
    send(card.c, 'down', x, y, 1);
    const res = await record(ms, (t) => send(window, 'move', x + 160 * Math.sin(2 * Math.PI * t), y + 120 * Math.sin(4 * Math.PI * t), 1));
    const mid = { x: x + 100, y: y + 60 };
    send(window, 'move', mid.x, mid.y, 1);
    await frame();
    await frame();
    const b = card.c.getBoundingClientRect();
    send(window, 'up', mid.x, mid.y, 0);
    return { ...res, moved: Math.round(Math.hypot(b.x + 90 - mid.x, b.y + 32 - mid.y)) };
  }

  const hydrate = () => { hydrateRoot(stage, node); };
  const bench = { mount, hydrate, verify, pan, zoom, drag, violations, tasks, frame, elements: () => stage.querySelectorAll('*').length };
  Object.assign(window, { bench });
}
declare global { interface Window { bench: any } }
