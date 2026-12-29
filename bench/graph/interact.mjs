// Real input (mouse, keyboard, touch) in a real browser. node interact.mjs <browser>
import * as pw from 'playwright';
import { start } from './serve.mjs';
const name = process.argv[2] ?? 'chromium';
const base = `http://127.0.0.1:${await start()}`;
const browser = await pw[name].launch({ headless: false });
const table = {};
for (const [page, v] of [['own', 'own-svg'], ['rf', 'rf-visible'], ['rfw', 'rf-window']]) {
  const out = (table[v] = {});
  const check = async (label, fn) => { try { const r = await fn(); out[label] = r === true ? 'ok' : r === false ? 'FAIL' : String(r); } catch (e) { out[label] = `FAIL ${e.message.split('\n')[0].slice(0, 80)}`; } };
  const open = async (extra = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 1320, height: 800 }, ...extra });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => (out.error = e.message.slice(0, 120)));
    await p.goto(`${base}/${page}.html?v=${v}&n=500`);
    await p.evaluate(() => bench.mount());
    await p.waitForTimeout(200);
    return p;
  };
  let p = await open();
  const view = () => p.evaluate(() => { const m = new DOMMatrix(getComputedStyle(document.querySelector('.react-flow__viewport, .ng-world')).transform); return { x: m.e, y: m.f, k: m.a }; });
  const cards = () => p.evaluate(() => [...document.querySelectorAll('[data-card]')].map((c) => { const r = c.getBoundingClientRect(); return { id: c.dataset.card, x: r.x, y: r.y }; }).filter((c) => c.x > 60 && c.x < 900 && c.y > 60 && c.y < 480));
  const at = (id) => p.evaluate((i) => { const r = document.querySelector(`[data-card="${i}"]`)?.getBoundingClientRect(); return r && { x: r.x, y: r.y }; }, id);
  const near = (a, b, d = 3) => Math.abs(a - b) <= d;

  await check('plain wheel scrolls the page', async () => {
    const a = await view();
    await p.mouse.move(640, 300);
    await p.mouse.wheel(0, 100);
    await p.waitForTimeout(400);
    const y = await p.evaluate(() => scrollY);
    const b = await view();
    await p.evaluate(() => scrollTo(0, 0));
    await p.waitForTimeout(100);
    return y > 0 && a.k === b.k && near(a.y, b.y, 0.5);
  });
  await check('ctrl + wheel zooms, page stays', async () => {
    const a = await view();
    await p.keyboard.down('Control');
    await p.mouse.wheel(0, 120);
    await p.waitForTimeout(300);
    await p.keyboard.up('Control');
    const b = await view();
    return b.k < a.k && (await p.evaluate(() => scrollY)) === 0;
  });
  await check('buttons', async () => {
    const a = await view();
    await p.click('[aria-label="Zoom in"]');
    await p.waitForTimeout(400);
    const b = await view();
    await p.click('[aria-label="Fit"]');
    await p.waitForTimeout(400);
    const c = await view();
    return (b.k > a.k && c.k < 0.3) || `FAIL ${a.k} ${b.k} ${c.k}`;
  });
  await p.context().close();
  p = await open();
  await check('drag a node', async () => {
    const c = (await cards())[0];
    await p.mouse.move(c.x + 60, c.y + 30);
    await p.mouse.down();
    await p.mouse.move(c.x + 100, c.y + 50, { steps: 8 });
    await p.waitForTimeout(50);
    const m = await at(c.id);
    await p.mouse.up();
    // d3-drag starts at the first move event, so the node stays one step (5 px) behind.
    return (near(m.x, c.x + 40, 6) && near(m.y, c.y + 20, 6)) || `FAIL moved ${m.x - c.x}, ${m.y - c.y}`;
  });
  await check('pan', async () => {
    const a = await view();
    const spot = await p.evaluate(() => { for (let x = 100; x < 900; x += 7) for (let y = 100; y < 500; y += 7) { const e = document.elementFromPoint(x, y); if (e?.matches('.react-flow__pane, .ng-root')) return { x, y }; } });
    await p.mouse.move(spot.x, spot.y);
    await p.mouse.down();
    await p.mouse.move(spot.x + 60, spot.y + 30, { steps: 6 });
    await p.mouse.up();
    const b = await view();
    return near(b.x - a.x, 60) && near(b.y - a.y, 30);
  });
  await check('select, ctrl adds', async () => {
    const [a, b] = await cards();
    await p.mouse.click(a.x + 60, a.y + 30);
    const one = await p.locator('.card.selected').count();
    const key = v.startsWith('rf') && (await p.evaluate(() => navigator.userAgent.includes('Mac'))) ? 'Meta' : 'Control';
    await p.keyboard.down(key);
    await p.mouse.click(b.x + 60, b.y + 30);
    await p.keyboard.up(key);
    return (one === 1 && (await p.locator('.card.selected').count()) === 2) || `FAIL ${one} then ${await p.locator('.card.selected').count()}`;
  });
  await check('connect by drag', async () => {
    const list = await cards();
    const a = list[0];
    const b = list.find((c) => c.x > a.x + 200 && Math.abs(c.y - a.y) < 160);
    const n = await p.locator('path.line').count();
    await p.mouse.move(a.x + 180, a.y + 32);
    await p.mouse.down();
    await p.mouse.move(b.x - 20, b.y + 32, { steps: 8 });
    await p.mouse.move(b.x + 1, b.y + 32, { steps: 3 });
    await p.mouse.up();
    await p.waitForTimeout(150);
    return (await p.locator('path.line').count()) === n + 1;
  });
  await check('keyboard: Tab, Enter, arrow', async () => {
    const id = (await cards())[2].id;
    await p.evaluate((i) => document.querySelector(`[data-card="${i}"]`).closest('[tabindex]').focus(), id);
    await p.keyboard.press('Enter');
    const a = await at(id);
    for (let i = 0; i < 4; i++) await p.keyboard.press('ArrowRight');
    await p.waitForTimeout(100);
    const b = await at(id);
    const live = await p.evaluate(() => document.querySelector('[aria-live]')?.textContent);
    return (b.x > a.x + 10 && !!live) || `FAIL ${b.x - a.x} "${live}"`;
  });
  await check('focus of a node outside the view', async () => {
    const id = await p.evaluate(() => { const all = [...document.querySelectorAll('[data-card]')]; const i = all.findIndex((e) => e.getBoundingClientRect().x > 1290); if (i < 1) return null; all[i - 1].closest('[tabindex]').focus({ preventScroll: true }); return all[i].dataset.card; });
    if (!id) return 'not in the DOM';
    await p.keyboard.press('Tab');
    await p.waitForTimeout(400);
    const s = await p.evaluate(() => [...document.querySelectorAll('.stage, .stage *')].filter((e) => e.scrollLeft || e.scrollTop).length);
    const seen = await p.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return !!document.activeElement.querySelector('[data-card]') && r.x >= 0 && r.y >= 0 && r.right <= 1280 && r.bottom <= 720; });
    return s ? `FAIL ${s} box scrolled inside, pointer and picture differ` : seen || 'FAIL focus is not in the view';
  });
  await check('tab stops / accessible names', async () => p.evaluate(() => { const t = [...document.querySelectorAll('.stage [tabindex="0"], .stage button, .stage a')]; return `${t.length} / ${t.filter((e) => e.getAttribute('aria-label')).length}`; }));
  await p.context().close();
  if (name === 'chromium') {
    p = await open({ hasTouch: true });
    const cdp = await p.context().newCDPSession(p);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    const pinch = async (onNode) => {
      // Two points at the same height, 100 px apart, both on empty space or both on nodes.
      const y = await p.evaluate((node) => { for (let y = 60; y < 480; y += 3) if ([600, 700].every((x) => !!document.elementFromPoint(x, y)?.closest('[data-card]') === node && !!document.elementFromPoint(x, y)?.closest('.edge, path, text, rect') === false)) return y; }, onNode);
      const x = onNode && y === undefined ? null : [600, 700];
      const pts = x ? [[600, y], [700, y]] : await p.evaluate(() => { const r = [...document.querySelectorAll('[data-card]')].map((c) => c.getBoundingClientRect()).find((c) => c.x > 100 && c.x < 800 && c.y > 60 && c.y < 480); return [[r.x + 40, r.y + 32], [r.x + 140, r.y + 32]]; });
      const a = await view();
      await touch('touchStart', pts);
      for (let i = 1; i <= 10; i++) { await touch('touchMove', [[pts[0][0] - i * 5, pts[0][1]], [pts[1][0] + i * 5, pts[1][1]]]); await p.waitForTimeout(16); }
      await touch('touchEnd', []);
      const b = await view();
      await p.click('[aria-label="Fit"]');
      return b.k / a.k > 1.5 || `FAIL factor ${(b.k / a.k).toFixed(2)}`;
    };
    await check('touch: drag a node', async () => {
      const c = (await cards())[0];
      await touch('touchStart', [[c.x + 60, c.y + 30]]);
      for (let i = 1; i <= 20; i++) { await touch('touchMove', [[c.x + 60 + i * 5, c.y + 30]]); await p.waitForTimeout(16); }
      await p.waitForTimeout(50);
      const m = await at(c.id);
      await touch('touchEnd', []);
      return m.x - c.x > 70 ? `ok, ${Math.round(100 - (m.x - c.x))} px behind the finger` : `FAIL ${m.x - c.x}`;
    });
    await check('touch: tap port, tap port', async () => {
      const list = await cards();
      const a = list[0];
      const ports = await p.evaluate(() => { const r = (e) => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }; const inside = ([x, y]) => x > 50 && x < 900 && y > 50 && y < 480; return [[...document.querySelectorAll('.port.out')].map(r).find(inside), [...document.querySelectorAll('.port.in')].map(r).filter(inside).at(-1)]; });
      const n = await p.locator('path.line').count();
      for (const [x, y] of ports) await p.touchscreen.tap(x, y);
      await p.waitForTimeout(150);
      return !!a && (await p.locator('path.line').count()) > n;
    });
    await check('touch: pinch on empty space', () => pinch(false));
    await p.waitForTimeout(400);
    await p.context().close();
    p = await open({ hasTouch: true });
    const cdp2 = await p.context().newCDPSession(p);
    cdp.send = cdp2.send.bind(cdp2);
    await check('touch: pinch on a node', () => pinch(true));
    await p.context().close();
  }
}
console.log(name);
console.table(Object.fromEntries(Object.keys(table['own-svg']).map((k) => [k, Object.fromEntries(Object.entries(table).map(([v, o]) => [v, o[k]]))])));
for (const [v, o] of Object.entries(table)) if (o.error) console.log(v, o.error);
await browser.close();
process.exit(0);
