// An answer that grows, 10 steps each second, against plain HTML with the same width and letters.
import { address, end, open } from './browser.mjs';
const grow = (way) => {
  const words = 'The answer grows while a person reads it and the page keeps its place. '.split(' ');
  const el = document.querySelector('[data-grow]');
  let i = 0;
  window.go = setInterval(() => {
    const p = el.lastElementChild;
    if (i % 12 === 11) el.append(document.createElement('p'));
    else p.append(words[i % words.length] + ' ' + words[(i * 7) % words.length] + ' ');
    i++;
    if (way === 'end') {
      const v = document.querySelector('.nd-conversation-view') ?? document.querySelector('#plain');
      v.scrollTop = v.scrollHeight;
    }
  }, 100);
};
const deaf = () => {
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
};
const same =
  '#plain { font: 14px/22px Figtree Variable, ui-sans-serif, sans-serif } #plain > div { width: 672px; margin: 0 auto 24px } #plain p { margin: 0 0 9px }';
const ways = {
  'plain, same width': ['plain', same],
  Conversation: ['nodaic'],
  'no edge, no dock': [
    'nodaic',
    '.nd-conversation-dock { visibility: hidden } .nd-edge-bar, .nd-edge-bar::before, .nd-edge-bar::after, .nd-conversation-dock::before { background: none !important; mask: none !important }',
  ],
  'no shadow, corner': [
    'nodaic',
    '*, *::before, *::after { box-shadow: none !important; border-radius: 0 !important }',
  ],
  'not followed': ['nodaic', '', null, 'stay'],
};
const kinds = {
  UpdateLayoutTree: 'style',
  Layout: 'layout',
  PrePaint: 'prepaint',
  Paint: 'paint',
  Layerize: 'layerize',
  Commit: 'commit',
  FunctionCall: 'script',
};
const run = async ([page, css, init, follow = 'end']) => {
  const b = await open();
  const p = await b.newPage({ viewport: { width: 1280, height: 600 } });
  if (init) await p.addInitScript(init);
  await p.goto(address + '?n=60&grow=' + page);
  await p.waitForSelector('[data-grow]', { state: 'attached', timeout: 5000 });
  if (css) await p.addStyleTag({ content: css });
  await p.waitForTimeout(1000);
  await p.evaluate(grow, follow);
  await p.waitForTimeout(300);
  const c = await b.newBrowserCDPSession();
  const cpu = async () =>
    (await c.send('SystemInfo.getProcessInfo')).processInfo.reduce((t, x) => t + x.cpuTime, 0);
  const t = await cpu();
  await p.waitForTimeout(3000);
  const all = (((await cpu()) - t) * 1000) / 3;
  await b.startTracing(p, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline'] });
  await p.waitForTimeout(2000);
  const { traceEvents: e } = JSON.parse((await b.stopTracing()).toString());
  const sum = {};
  let frames = 0;
  for (const x of e) {
    if (x.name === 'Layerize') frames++;
    const k = kinds[x.name];
    if (k && x.tdur) sum[k] = (sum[k] ?? 0) + x.tdur / 2000;
  }
  await b.close();
  return { all, frames: frames / 2, ...sum };
};
const jobs = Object.entries(ways).flatMap(([n, w]) => [0, 1, 2].map(() => [n, w]));
const res = {};
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (jobs.length) {
      const [n, w] = jobs.shift();
      (res[n] ??= []).push(await run(w));
    }
  }),
);
const cols = ['all', 'frames', ...new Set(Object.values(kinds))];
console.log('ms for each second'.padEnd(18), cols.map((c) => c.padStart(9)).join(''));
for (const n of Object.keys(ways))
  console.log(
    n.padEnd(18),
    cols
      .map((c) =>
        res[n]
          .map((r) => r[c] ?? 0)
          .toSorted((a, b) => a - b)[1]
          .toFixed(1)
          .padStart(9),
      )
      .join(''),
  );
end();
