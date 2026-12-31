// One endless mark in a page that does nothing else: processor time for each second.
import { address, end, middle, open, timeOf } from './browser.mjs';
for (const motion of ['full', 'steps'])
  for (const mark of ['none', 'dots', 'spinner', 'path']) {
    const r = await Promise.all(
      [0, 1, 2].map(async () => {
        const b = await open();
        const p = await b.newPage({ viewport: { width: 1280, height: 600 } });
        await p.goto(address + '?motion=' + motion + '&mark=' + mark);
        await p.waitForSelector('.nd-message');
        await p.waitForTimeout(2200);
        const time = await timeOf(b);
        const t = await time();
        await p.waitForTimeout(3000);
        const all = (((await time()) - t) * 1000) / 3;
        await b.close();
        return all;
      }),
    );
    console.log(motion.padEnd(6), mark.padEnd(8), middle(r).toFixed(1), 'ms for each second');
  }
end();
