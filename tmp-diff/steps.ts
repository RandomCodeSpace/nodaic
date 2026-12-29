import { firefox, webkit } from 'playwright';
await Promise.all(
  [firefox, webkit].map(async (type) => {
    const b = await type.launch();
    const p = await b.newPage({ viewport: { width: 1000, height: 632 } });
    const log: string[] = [type.name()];
    p.on('pageerror', (e) => log.push(e.message));
    await p.goto(`http://127.0.0.1:4391/?kind=box&long=1`);
    await p.waitForSelector('.nd-diff-line');
    await p.waitForTimeout(400);
    log.push(
      ...(await p.evaluate(async () => {
        const v = document.querySelector('.nd-diff-view')!;
        const f = async (n: number) => {
          for (let i = 0; i < n; i++) await new Promise((d) => requestAnimationFrame(d));
        };
        const rows = () => [...document.querySelectorAll<HTMLElement>('.nd-diff-line')];
        const edge = v.getBoundingClientRect().top;
        const out: string[] = [];
        const state = () => {
          const s = [...document.querySelectorAll<HTMLElement>('.nd-diff-slice')];
          return s
            .map(
              (e, i) =>
                [
                  i,
                  Math.round(e.getBoundingClientRect().top - edge),
                  Math.round(e.getBoundingClientRect().height),
                  e.querySelector('pre') ? 't' : 'R',
                  e.style.minBlockSize,
                ] as const,
            )
            .filter((x) => x[1] + x[2] > -900 && x[1] < 1500)
            .map((x) => x.join(':'))
            .join(' ');
        };
        v.scrollTop = 25000;
        await f(8);
        out.push(`${v.scrollTop} ${state()}`);
        for (let i = 0; i < 18; i++) {
          const r = rows().find((e) => e.getBoundingClientRect().bottom > edge + 20);
          const name = r?.textContent!.slice(0, 10);
          const a = r?.getBoundingClientRect().top;
          v.scrollTop += i < 16 ? -300 : 300;
          await f(4);
          const n = rows().find((e) => e.textContent!.startsWith(name!));
          out.push(`${name} ${a} → ${n?.getBoundingClientRect().top} at ${v.scrollTop} | ${state()}`);
        }
        return out;
      })),
    );
    console.log(log.join('\n'));
    await b.close();
  }),
);
