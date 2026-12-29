import { chromium } from 'playwright';
const out = process.argv[2]!;
const b = await chromium.launch();
const jobs = ['paper', 'transit'].flatMap((look) =>
  ['light', 'dark'].flatMap((scheme) => [1000, 390].map((w) => [look, scheme, w] as const)),
);
await Promise.all(
  jobs.map(async ([look, scheme, w]) => {
    const p = await b.newPage({ viewport: { width: w, height: 900 } });
    p.on('pageerror', (e) => console.log(e.message));
    p.on('console', (m) => m.type() === 'error' && console.log(m.text()));
    await p.goto(`http://127.0.0.1:4391/?look=${look}&scheme=${scheme}`);
    await p.waitForSelector('.nd-diff');
    await p.evaluate(() => document.fonts.ready);
    if (w === 1000) await p.hover('.nd-diff-line:nth-child(5) .nd-diff-code');
    await p.waitForTimeout(200);
    await p.screenshot({ path: `${out}/${look}-${scheme}-${w}.png` });
    await p.close();
  }),
);
await b.close();
