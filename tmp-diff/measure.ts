import { chromium } from 'playwright';
const base = 'http://127.0.0.1:4392';
const slow = Number(process.argv[2] ?? 1);
const kinds = (process.argv[3] ?? 'simple,box,page').split(',');
const query = process.argv[4] ?? 'n=5000';
const b = await chromium.launch({ args: ['--enable-precise-memory-info', '--js-flags=--expose-gc'] });
for (const kind of kinds) {
  const p = await b.newPage({ viewport: { width: 1200, height: 900 } });
  const c = await p.context().newCDPSession(p);
  p.on('pageerror', (e) => console.log('ERR', e.message));
  p.on('console', (m) => m.type() === 'error' && console.log(m.text()));
  await c.send('Performance.enable');
  await c.send('Emulation.setCPUThrottlingRate', { rate: slow });
  const get = async () =>
    Object.fromEntries(
      (await c.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]),
    ) as Record<string, number>;
  await p.addInitScript(() => {
    const w = window as any;
    const seen = () => {
      if (document.querySelector('.nd-diff-line, .simple tr'))
        requestAnimationFrame(() =>
          setTimeout(() => {
            w.first = performance.now() - performance.getEntriesByName('start')[0]!.startTime;
          }),
        );
      else requestAnimationFrame(seen);
    };
    requestAnimationFrame(seen);
  });
  await p.goto(`${base}/?kind=${kind}&${query}`);
  await p.waitForFunction(() => (window as any).first);
  const first = await p.evaluate(() => (window as any).first);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(500);
  await c.send('HeapProfiler.collectGarbage');
  const a = await get();
  const els = await p.evaluate(() => document.querySelectorAll('*').length);
  await p.mouse.move(600, 400);
  await p.evaluate(() => {
    const w = window as any;
    w.t = [];
    let l = performance.now();
    const f = (n: number) => {
      w.t.push(n - l);
      l = n;
      if (!w.halt) requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  const s0 = await get();
  for (let i = 0; i < 100; i++) {
    await p.mouse.wheel(0, 400);
    await p.waitForTimeout(25);
  }
  const s1 = await get();
  const t: number[] = await p.evaluate(() => {
    (window as any).halt = true;
    return (window as any).t.slice(1);
  });
  const at = await p.evaluate(
    () =>
      (document.querySelector('.nd-diff[data-scroll] .nd-diff-view, .wrap') ?? document.documentElement)
        .scrollTop,
  );
  const max = await p.evaluate(() => document.querySelectorAll('*').length);
  // one comment on a line of the screen
  await p.waitForTimeout(300);
  const comment = await p.evaluate(async () => {
    const all = [...document.querySelectorAll<HTMLElement>('.nd-diff-add, .simple button')];
    const button = all.find((x) => x.getBoundingClientRect().top > 300)!;
    const s = performance.now();
    button.click();
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
    return performance.now() - s;
  });
  const key = await p.evaluate(async () => {
    const area = document.querySelector('textarea')!;
    const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
    const s = performance.now();
    for (let i = 0; i < 20; i++) {
      set.call(area, 'x'.repeat(i + 1));
      area.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
    }
    return (performance.now() - s) / 20;
  });
  const d = (n: string) => ((s1[n]! - s0[n]!) * 1000).toFixed(0);
  console.log(
    kind.padEnd(7),
    `x${slow}`,
    'first',
    first.toFixed(0),
    'ms | elements',
    els,
    '→',
    max,
    '| heap',
    (a.JSHeapUsedSize! / 1e6).toFixed(1),
    'MB | scrolled',
    at,
    'frames',
    t.length,
    '>34ms',
    t.filter((x) => x > 34).length,
    '>50ms',
    t.filter((x) => x > 50).length,
    'max',
    Math.max(...t).toFixed(0),
    '| script',
    d('ScriptDuration'),
    'layout',
    d('LayoutDuration'),
    'style',
    d('RecalcStyleDuration'),
    'task',
    d('TaskDuration'),
    'ms | comment',
    comment.toFixed(0),
    'ms, letter',
    key.toFixed(1),
    'ms',
  );
  await p.close();
}
await b.close();
