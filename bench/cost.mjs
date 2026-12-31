// What one component costs, from 200 of them: script, style, layout, elements, listeners and memory.
import { address, end } from './browser.mjs';
import { chromium } from '@playwright/test';
const N = 200;
const b = await chromium.launch({ args: ['--disable-gpu', '--js-flags=--expose-gc'] });
const p = await b.newPage({ viewport: { width: 1280, height: 600 } });
await p.goto(address);
await p.waitForTimeout(300);
const c = await p.context().newCDPSession(p);
await c.send('Performance.enable');
await c.send('HeapProfiler.enable');
const metrics = async () =>
  Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
const names = await p.evaluate(() => Object.keys(window.kinds));
console.log(
  `cost of one, from ${N}`.padEnd(24),
  ['script us', 'style us', 'layout us', 'elements', 'listeners', 'kB'].map((x) => x.padStart(11)).join(''),
);
for (const n of names) {
  const r = [];
  for (let i = 0; i < 4; i++) {
    await p.evaluate(() => window.draw(null, 0));
    await c.send('HeapProfiler.collectGarbage');
    const m = await metrics();
    const t = await p.evaluate(
      ([n, N]) => {
        const a = performance.now();
        window.draw(n, N);
        const b = performance.now();
        void getComputedStyle(document.querySelector('#app *:last-child')).color;
        const c = performance.now();
        void document.body.offsetHeight;
        return [b - a, c - b, performance.now() - c];
      },
      [n, N],
    );
    const el = await p.evaluate(() => document.querySelectorAll('#app *').length - 1);
    await c.send('HeapProfiler.collectGarbage');
    const k = await metrics();
    r.push([
      ...t.map((x) => (x * 1000) / N),
      el / N,
      (k.JSEventListeners - m.JSEventListeners) / N,
      (k.JSHeapUsedSize - m.JSHeapUsedSize) / 1024 / N,
    ]);
  }
  const med = r[0].map(
    (_, i) =>
      r
        .slice(1)
        .map((x) => x[i])
        .toSorted((a, b) => a - b)[1],
  );
  console.log(n.padEnd(24), med.map((x, i) => x.toFixed(i < 3 ? 0 : 1).padStart(11)).join(''));
}
await b.close();
end();
