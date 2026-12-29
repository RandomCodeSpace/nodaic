import { chromium, firefox, webkit } from 'playwright';
// When does the browser itself correct the position, and does it do it after a script did it?
const html = (none: boolean) =>
  `<!doctype html><style>body{margin:0}#b{height:600px;overflow:auto;${none ? 'overflow-anchor:none' : ''}}.s{height:1000px}</style><div id=b>${'<div class=s>x</div>'.repeat(20)}</div>`;
await Promise.all(
  [chromium, firefox, webkit].map(async (type) => {
    const b = await type.launch();
    for (const none of [false, true]) {
      const p = await b.newPage();
      await p.setContent(html(none));
      const r = await p.evaluate(async () => {
        const box = document.querySelector('#b')!;
        const s = document.querySelectorAll<HTMLElement>('.s');
        const f = () => new Promise((d) => requestAnimationFrame(() => setTimeout(d)));
        const out: Record<string, number> = {};
        box.scrollTop = 5000;
        await f();
        await f();
        s[2]!.style.height = '1700px';
        box.getBoundingClientRect();
        s[5]!.getBoundingClientRect();
        out['after a forced layout'] = box.scrollTop;
        await f();
        await f();
        out['after a frame'] = box.scrollTop;
        box.scrollTop = 9000;
        await f();
        await f();
        s[3]!.style.height = '1700px';
        s[5]!.getBoundingClientRect();
        box.scrollTop = 9700;
        out['script sets'] = box.scrollTop;
        await f();
        await f();
        out['script, then a frame'] = box.scrollTop;
        box.scrollTop = 9000;
        s[4]!.style.height = '1700px';
        s[5]!.getBoundingClientRect();
        box.scrollTop += 700;
        await f();
        await f();
        out['same step, script +700'] = box.scrollTop;
        return out;
      });
      console.log(type.name(), none ? 'none' : 'auto', JSON.stringify(r));
      await p.close();
    }
    await b.close();
  }),
);
