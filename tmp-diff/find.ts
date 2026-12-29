import { chromium, firefox, webkit } from 'playwright';
for (const type of [chromium, firefox, webkit]) {
  const b = await type.launch();
  for (const kind of ['box', 'page']) {
    const p = await b.newPage({ viewport: { width: 1000, height: 632 } });
    await p.goto(`http://127.0.0.1:4391/?kind=${kind}&long=1`);
    await p.waitForSelector('.nd-diff-line');
    await p.waitForTimeout(400);
    console.log(
      type.name(),
      kind,
      JSON.stringify(
        await p.evaluate(async () => {
          const s = kindOf();
          function kindOf() {
            return document.querySelector('.nd-diff[data-scroll] .nd-diff-view') ?? document.documentElement;
          }
          const at = () => {
            const g = getSelection()!;
            const r = g.rangeCount ? g.getRangeAt(0).getBoundingClientRect() : null;
            const sl = [...document.querySelectorAll<HTMLElement>('.nd-diff-slice')];
            const k = sl.findIndex((e) => g.anchorNode && e.contains(g.anchorNode));
            return [
              Math.round(s.scrollTop),
              'match top',
              Math.round(r?.top ?? -1),
              'slice',
              k,
              sl[k]?.querySelector('pre') ? 'text' : 'rows',
              Math.round(sl[k]?.getBoundingClientRect().top ?? 0),
              Math.round(sl[k]?.getBoundingClientRect().height ?? 0),
              g.toString(),
            ].join(' ');
          };
          const out: unknown[] = [];
          out.push((window as any).find('line 1500 end'));
          out.push(at());
          for (let i = 0; i < 5; i++) {
            await new Promise((d) => requestAnimationFrame(() => setTimeout(d)));
            out.push(at());
          }
          return out;
        }),
        null,
        0,
      ),
    );
    await p.close();
  }
  await b.close();
}
