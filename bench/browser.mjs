import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { chromium } from '@playwright/test';
const root = join(import.meta.dirname, 'out');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = createServer((q, a) => {
  let f = join(root, q.url.split('?')[0]);
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!existsSync(f)) {
    a.writeHead(404);
    a.end();
    return;
  }
  a.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' });
  a.end(readFileSync(f));
});
await new Promise((r) => server.listen(0, r));
export const address = 'http://localhost:' + server.address().port + '/';
export const end = () => server.close();
/** As a remote desktop: no graphics card, real scroll bars. Give the page 1280 x 600. */
export const open = () =>
  chromium.launch({
    ignoreDefaultArgs: ['--hide-scrollbars'],
    args: ['--disable-gpu', '--disable-gpu-compositing'],
  });
/** The processor time of all processes of the browser, in seconds */
export const timeOf = async (browser) => {
  const c = await browser.newBrowserCDPSession();
  return async () =>
    (await c.send('SystemInfo.getProcessInfo')).processInfo.reduce((t, x) => t + x.cpuTime, 0);
};
export const middle = (all) => all.toSorted((a, b) => a - b)[all.length >> 1];
