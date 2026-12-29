// One round: each variant once, in a new browser. Adds lines to results/<out>.jsonl.
// node run.mjs <browser> <nodes> <round> [style] [out] [extra query] [variants]
import { appendFileSync, mkdirSync } from 'node:fs';
import os from 'node:os';
import * as pw from 'playwright';
import { start } from './serve.mjs';
const [name, n, round, style = 'curve', out = 'main', extra = '', only = ''] = process.argv.slice(2);
mkdirSync('results', { recursive: true });
const base = `http://127.0.0.1:${await start()}`;
const ALL = ['own-svg', 'own-canvas', 'rf-all', 'rf-visible', 'rf-window'];
const list = only ? only.split(',') : ALL;
const order = list.map((_, i) => list[(i + Number(round)) % list.length]);
const pageOf = (v) => (v === 'rf-window' ? 'rfw' : v.split('-')[0]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cpu = () => os.cpus().reduce((a, c) => { const t = Object.values(c.times).reduce((x, y) => x + y); return [a[0] + t - c.times.idle, a[1] + t]; }, [0, 0]);
const load = async (ms) => { const a = cpu(); await sleep(ms); const b = cpu(); return (b[0] - a[0]) / (b[1] - a[1]); };
const stats = (r, hz) => {
  const t = r.times.slice().sort((a, b) => a - b);
  const q = (p) => t[Math.min(t.length - 1, Math.floor(p * t.length))];
  const dropped = r.times.reduce((s, x) => s + Math.max(0, Math.round(x / hz) - 1), 0);
  const total = r.times.reduce((s, x) => s + Math.max(1, Math.round(x / hz)), 0);
  return { med: q(0.5), p95: q(0.95), p99: q(0.99), max: t.at(-1), dropped, total, long: r.tasks.length, input: r.work / r.times.length, moved: r.moved, ...(r.least && { least: +r.least.toFixed(3), end: +r.end.toFixed(3) }) };
};
for (const v of order) {
  let before = await load(500);
  for (let i = 0; i < 40 && before > 0.4; i++) before = await load(500);
  const browser = await pw[name].launch({ headless: false });
  const chrome = name === 'chromium';
  const row = { browser: name, v, n: Number(n), round: Number(round), style, extra, cpuBefore: +before.toFixed(2) };
  const open = async (query) => {
    const p = await browser.newPage({ viewport: { width: 1320, height: 900 } });
    p.on('pageerror', (e) => (row.error = e.message.slice(0, 200)));
    await p.goto(`${base}/${pageOf(v)}.html?v=${v}&n=${n}&style=${style}${extra}${query}`);
    await p.waitForTimeout(300);
    return p;
  };
  const cpu0 = cpu();
  for (const view of ['fit', 'center']) {
    const p = await open(`&view=${view}`);
    const cdp = chrome ? await p.context().newCDPSession(p) : null;
    const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
    if (cdp) await cdp.send('Performance.enable');
    const m0 = cdp && (await metrics());
    const { paint } = await p.evaluate(() => bench.mount());
    await p.waitForTimeout(400);
    const m1 = cdp && (await metrics());
    const d = (k) => +((m1[k] - m0[k]) * 1000).toFixed(1);
    const mount = { paint: +paint.toFixed(1), ...(cdp && { script: d('ScriptDuration'), layout: d('LayoutDuration') + d('RecalcStyleDuration'), task: d('TaskDuration') }) };
    mount.longTasks = await p.evaluate(() => bench.tasks.slice());
    mount.verify = await p.evaluate(() => bench.verify());
    mount.elements = await p.evaluate(() => bench.elements());
    row[view] = mount;
    if (view === 'center') {
      if (cdp) {
        await cdp.send('HeapProfiler.enable');
        await cdp.send('HeapProfiler.collectGarbage');
        const h = await cdp.send('Runtime.getHeapUsage');
        row.heapMB = +(h.usedSize / 1e6).toFixed(2);
        row.domHeapMB = +((h.embedderHeapUsedSize ?? 0) / 1e6).toFixed(2);
      }
      const hz = await p.evaluate(async () => { const t = []; let a = await bench.frame(); for (let i = 0; i < 60; i++) { const b = await bench.frame(); t.push(b - a); a = b; } return t.sort((x, y) => x - y)[30]; });
      row.hz = +hz.toFixed(2);
      row.pan = stats(await p.evaluate(() => bench.pan()), hz);
      await p.waitForTimeout(300);
      row.drag = stats(await p.evaluate(() => bench.drag()), hz);
      await p.waitForTimeout(300);
      row.zoom = stats(await p.evaluate(() => bench.zoom()), hz);
    }
    row.csp = (row.csp ?? 0) + (await p.evaluate(() => bench.violations.length));
    await p.close();
  }
  await browser.close();
  const cpu1 = cpu();
  row.cpuDuring = +((cpu1[0] - cpu0[0]) / (cpu1[1] - cpu0[1])).toFixed(2);
  appendFileSync(`results/${out}.jsonl`, `${JSON.stringify(row)}\n`);
}
process.exit(0);
