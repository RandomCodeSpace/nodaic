import { webkit } from 'playwright';
const b = await webkit.launch();
await Promise.all(
  ['page', 'box'].map(async (kind) => {
    const p = await b.newPage({ viewport: { width: 1000, height: 700 } });
    await p.addInitScript(() => {
      const w = window as any;
      w.log = [];
      const R = window.ResizeObserver;
      window.ResizeObserver = class extends R {
        constructor(cb: ResizeObserverCallback) {
          super((e, o) => {
            w.log.push(
              'RO ' +
                e
                  .map(
                    (x) =>
                      [...(x.target.parentElement?.children ?? [])].indexOf(x.target) +
                      ':' +
                      Math.round(x.contentRect.height),
                  )
                  .join(' ') +
                ' at ' +
                document.scrollingElement!.scrollTop,
            );
            cb(e, o);
            w.log.push(' → ' + document.scrollingElement!.scrollTop);
          });
        }
      };
      window.addEventListener('error', (e) => w.log.push('ERROR ' + e.message));
      window.addEventListener('scroll', () => w.log.push('scroll ' + document.scrollingElement!.scrollTop));
    });
    await p.goto(`http://127.0.0.1:4391/?kind=${kind}&n=5000`);
    await p.waitForSelector('.nd-diff-line');
    await p.waitForTimeout(300);
    await p.evaluate(() =>
      document.querySelector<HTMLElement>('.nd-diff-view')!.focus({ preventScroll: true }),
    );
    await p.keyboard.press('End');
    await p.waitForTimeout(1500);
    for (let i = 0; i < 5; i++) {
      await p.keyboard.press('PageUp');
      await p.waitForTimeout(400);
    }
    await p.mouse.move(500, 300);
    for (let i = 0; i < 20; i++) {
      await p.mouse.wheel(0, -500);
      await p.waitForTimeout(40);
    }
    const log: string[] = await p.evaluate(() => (window as any).log);
    log.forEach((x, i) => {
      if (x.startsWith('ERROR'))
        console.log(
          kind +
            '\n' +
            log
              .slice(Math.max(0, i - 6), i + 3)
              .map((y) => '   ' + y.slice(0, 200))
              .join('\n'),
        );
    });
  }),
);
await b.close();
