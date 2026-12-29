// Frames that really reached the screen, from a Chromium trace. rAF alone does not see slow raster work.
// node present.mjs <nodes> <round> [variants] [layer]
import { appendFileSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { start } from './serve.mjs';
const [n, round, only = 'own-svg,own-canvas,rf-all,rf-visible,rf-window', layer = '0'] = process.argv.slice(2);
mkdirSync('results', { recursive: true });
const base = `http://127.0.0.1:${await start()}`;
const list = only.split(',');
for (const v of list.map((_, i) => list[(i + Number(round)) % list.length])) {
  const browser = await chromium.launch({ headless: false });
  const p = await browser.newPage({ viewport: { width: 1320, height: 900 } });
  await p.goto(`${base}/${v === 'rf-window' ? 'rfw' : v.split('-')[0]}.html?v=${v}&n=${n}&layer=${layer}`);
  await p.evaluate(() => bench.mount());
  await p.waitForTimeout(500);
  for (const g of ['pan', 'zoom', 'drag']) {
    await browser.startTracing(p, { categories: ['disabled-by-default-devtools.timeline.frame', 'devtools.timeline.frame', 'disabled-by-default-devtools.timeline', 'devtools.timeline', 'cc,benchmark'] });
    const r = await p.evaluate((k) => bench[k](), g);
    const { traceEvents: e } = JSON.parse((await browser.stopTracing()).toString());
    // One PipelineReporter for each frame of the renderer that shows the page.
    const count = {};
    for (const x of e) {
      const c = x.args?.chrome_frame_reporter ?? x.args?.frame_reporter;
      if (x.name === 'PipelineReporter' && c) count[c.state] = (count[c.state] ?? 0) + 1;
    }
    const names = {};
    for (const x of e) if (['DrawFrame', 'DroppedFrame', 'BeginFrame', 'ActivateLayerTree'].includes(x.name)) names[x.name] = (names[x.name] ?? 0) + 1;
    const sum = (k) => +(e.filter((x) => x.name === k && x.dur).reduce((a, x) => a + x.dur, 0) / 1000).toFixed(0);
    const row = { v, n: Number(n), round: Number(round), layer, g, raf: r.times.length, count, names, rasterMs: sum('RasterTask'), paintMs: sum('Paint'), gpuMs: sum('GPUTask') };
    appendFileSync('results/present.jsonl', `${JSON.stringify(row)}\n`);
    console.log(JSON.stringify(row));
    await p.waitForTimeout(200);
  }
  await browser.close();
}
process.exit(0);
