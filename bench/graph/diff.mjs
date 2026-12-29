// Compares screenshots with the browser: part of pixels that differ by more than 48 of 255 in a channel.
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [ref, ...files] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage();
const url = (f) => `data:image/png;base64,${readFileSync(f).toString('base64')}`;
for (const f of files) {
  const r = await p.evaluate(async ([a, c]) => {
    const px = async (u) => { const i = new Image(); i.src = u; await i.decode(); const k = new OffscreenCanvas(i.width, i.height).getContext('2d'); k.drawImage(i, 0, 0); return k.getImageData(0, 0, i.width, 720).data; };
    const [x, y] = [await px(a), await px(c)];
    let n = 0, ink = 0;
    for (let i = 0; i < x.length; i += 4) {
      if (Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2])) > 48) n++;
      if (Math.abs(y[i] - 247) + Math.abs(y[i + 1] - 244) + Math.abs(y[i + 2] - 238) > 12) ink++;
    }
    return { differs: `${((400 * n) / x.length).toFixed(2)}%`, ink: `${((400 * ink) / x.length).toFixed(1)}%` };
  }, [url(ref), url(f)]);
  console.log(f, r);
}
await b.close();
