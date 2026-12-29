// Quick check of all variants: same picture, all interactions work with real input.
import { mkdirSync } from 'node:fs';
import * as pw from 'playwright';
import { start } from './serve.mjs';
const [name = 'chromium', n = '50', style = 'curve', view = 'center'] = process.argv.slice(2);
mkdirSync('shots', { recursive: true });
const base = `http://127.0.0.1:${await start()}`;
const browser = await pw[name].launch({ headless: false });
const VARIANTS = [['own', 'own-svg'], ['own', 'own-canvas'], ['rf', 'rf-all'], ['rf', 'rf-visible'], ['rfw', 'rf-window']];
for (const [page, v] of VARIANTS) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  await p.goto(`${base}/${page}.html?v=${v}&n=${n}&style=${style}&view=${view}`);
  const paint = await p.evaluate(() => bench.mount());
  const check = await p.evaluate(() => bench.verify());
  await p.waitForTimeout(300);
  await p.screenshot({ path: `shots/${name}-${v}-${n}-${style}-${view}.png` });
  const med = (r) => ({ frames: r.times.length, med: r.times.sort((a, b) => a - b)[r.times.length >> 1], moved: r.moved });
  const pan = med(await p.evaluate(() => bench.pan(400)));
  const drag = view === 'center' ? med(await p.evaluate(() => bench.drag(400))) : null;
  const zoom = med(await p.evaluate(() => bench.zoom(400)));
  console.log(v, Math.round(paint.paint), JSON.stringify(check), 'pan', JSON.stringify(pan), 'drag', JSON.stringify(drag), 'zoom', JSON.stringify(zoom), 'csp', await p.evaluate(() => bench.violations.length), errors.join(' | '));
  await p.close();
}
await browser.close();
process.exit(0);
