// 150 steps of a scroll, one each 33.3 ms: processor time for each picture, and the pictures above 33.3 ms.
import { address, end, middle, open, timeOf } from './browser.mjs';
const res = [],
  gaps = [];
for (let i = 0; i < 3; i++) {
  const b = await open();
  const p = await b.newPage({ viewport: { width: 1280, height: 600 } });
  await p.goto(address + '?page=scroll');
  await p.waitForSelector('.nd-conversation-view');
  await p.mouse.move(600, 300);
  await p.waitForTimeout(900);
  const time = await timeOf(b);
  const t = await time();
  gaps.push(
    ...(await p.evaluate(async () => {
      const v = document.querySelector('.nd-conversation-view'),
        out = [];
      for (let i = 0; i < 150; i++) {
        const t = performance.now();
        v.scrollBy(0, i < 75 ? -100 : 100);
        await new Promise((r) =>
          requestAnimationFrame(() => {
            const m = new MessageChannel();
            m.port1.onmessage = r;
            m.port2.postMessage(0);
          }),
        );
        out.push(performance.now() - t);
        await new Promise((r) => setTimeout(r, Math.max(0, 33.3 - (performance.now() - t))));
      }
      return out;
    })),
  );
  res.push((((await time()) - t) * 1000) / 150);
  await b.close();
}
console.log(
  'scroll:',
  middle(res).toFixed(2),
  'ms for each picture,',
  gaps.filter((x) => x > 33.3).length,
  'of',
  gaps.length,
  'above 33.3 ms',
);
end();
