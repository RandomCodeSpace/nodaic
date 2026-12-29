import { chromium, firefox, webkit } from 'playwright';
// Real keys: End, Home, PageUp from the end, and a wheel up from the end. The page must arrive and stay.
await Promise.all(
  [chromium, firefox, webkit].map(async (type) => {
    const b = await type.launch();
    const out: string[] = [type.name()];
    await Promise.all(
      ['box', 'page'].map(async (kind) => {
        const p = await b.newPage({ viewport: { width: 1000, height: 700 } });
        p.on('pageerror', (e) => out.push('ERR ' + e.message));
        await p.goto(`http://127.0.0.1:4391/?kind=${kind}&n=5000`);
        await p.waitForSelector('.nd-diff-line');
        await p.waitForTimeout(300);
        await p.evaluate(() =>
          document.querySelector<HTMLElement>('.nd-diff-view')!.focus({ preventScroll: true }),
        );
        const at = () =>
          p.evaluate(() => {
            const v =
              document.querySelector('.nd-diff[data-scroll] .nd-diff-view') ?? document.scrollingElement!;
            const e = v.getBoundingClientRect().top;
            const top = v === document.scrollingElement ? 0 : e;
            const el = [...document.querySelectorAll<HTMLElement>('.nd-diff-slice')].filter((x) => {
              const r = x.getBoundingClientRect();
              return r.bottom > top && r.top < top + v.clientHeight;
            });
            return `${Math.round(v.scrollTop)}/${v.scrollHeight - v.clientHeight} ${el.every((x) => !x.querySelector('pre')) ? 'rows' : 'TEXT'}`;
          });
        const r: string[] = [];
        await p.keyboard.press('End');
        await p.waitForTimeout(1500);
        r.push('End ' + (await at()));
        for (let i = 0; i < 5; i++) {
          await p.keyboard.press('PageUp');
          await p.waitForTimeout(400);
        }
        r.push('5 PageUp ' + (await at()));
        await p.mouse.move(500, 300);
        for (let i = 0; i < 20; i++) {
          await p.mouse.wheel(0, -500);
          await p.waitForTimeout(40);
        }
        await p.waitForTimeout(300);
        r.push('20 wheel -500 ' + (await at()));
        await p.keyboard.press('Home');
        await p.waitForTimeout(1500);
        r.push('Home ' + (await at()));
        out.push(`  ${kind}: ${r.join(' | ')}`);
      }),
    );
    console.log(out.join('\n'));
    await b.close();
  }),
);
