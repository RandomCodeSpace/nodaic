// Server HTML under the strict policy. Run after: vite build && vite build --ssr src/server.tsx --outDir dist-ssr
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import * as pw from 'playwright';
import { start } from './serve.mjs';
const { pages } = await import('./dist-ssr/server.js');
mkdirSync('shots', { recursive: true });
for (const [k, render] of Object.entries(pages)) {
  const html = render();
  const shell = readFileSync(`dist/${k === 'static' ? 'own' : k}.html`, 'utf8');
  writeFileSync(`dist/ssr-${k}.html`, shell.replace('<div class="stage"></div>', () => `<div class="stage">${html}</div>`));
  console.log(k, 'bytes', html.length, 'style attributes', html.match(/ style="/g)?.length ?? 0);
}
const base = `http://127.0.0.1:${await start()}`;
for (const name of process.argv.slice(2)) {
  const browser = await pw[name].launch({ headless: false });
  for (const k of Object.keys(pages)) {
    const p = await browser.newPage({ viewport: { width: 1320, height: 900 } });
    let policy = 0;
    const other = new Set();
    p.on('console', (m) => { if (/Content.Security.Policy|Refused to|violates/i.test(m.text())) { policy++; if (policy === 1) other.add(m.text().slice(0, 220)); } else if (m.type() === 'error') other.add(m.text().slice(0, 150)); });
    p.on('pageerror', (e) => other.add(e.message.slice(0, 150)));
    await p.goto(`${base}/ssr-${k}.html?v=${k}-svg&n=50`);
    await p.waitForTimeout(300);
    await p.screenshot({ path: `shots/${name}-ssr-${k}-before.png` });
    const line = { violations: policy };
    if (k !== 'static') {
      await p.evaluate(() => bench.hydrate());
      await p.waitForTimeout(500);
      await p.screenshot({ path: `shots/${name}-ssr-${k}-after.png` });
      const v = await p.evaluate(() => bench.verify());
      line.afterHydrate = `${v.wrong} of ${v.expected} nodes at a wrong place`;
    }
    console.log(name, k, JSON.stringify(line), [...other].join(' | '));
    await p.close();
  }
  await browser.close();
}
process.exit(0);
