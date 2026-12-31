// The browser of the measures, as on a remote desktop: no graphics card, 1280 x 600, real scroll bars.
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { buildPage } from './build.ts';

const types: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
};

export interface Site {
  address: string;
  close: () => void;
}

/** Builds the page and gives its address. */
export async function openSite(): Promise<Site> {
  const files = await buildPage('page.tsx');
  files.set('', readFileSync(join(import.meta.dirname, 'index.html')));
  const server = createServer((request, response) => {
    const name = new URL(request.url ?? '/', 'http://localhost').pathname.slice(1);
    const file = files.get(name);
    response.writeHead(file === undefined ? 404 : 200, {
      'content-type': types[extname(name) || '.html'] ?? '',
    });
    response.end(file);
  });
  await new Promise<void>((done) => {
    server.listen(0, '127.0.0.1', done);
  });
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a server with a port always has this address
  const { port } = server.address() as AddressInfo;
  return { address: `http://127.0.0.1:${String(port)}/`, close: () => server.close() };
}

export const openBrowser = (): Promise<Browser> =>
  chromium.launch({
    ignoreDefaultArgs: ['--hide-scrollbars'],
    args: ['--disable-gpu', '--disable-gpu-compositing', '--js-flags=--expose-gc'],
  });

export async function openPage(browser: Browser, address: string): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 600 } });
  await page.goto(address);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  return page;
}

/** Gives a function that reads the processor time of all processes of the browser, in milliseconds. */
export async function processorOf(browser: Browser): Promise<() => Promise<number>> {
  const session = await browser.newBrowserCDPSession();
  return async () => {
    const { processInfo } = await session.send('SystemInfo.getProcessInfo');
    return processInfo.reduce((sum, { cpuTime }) => sum + cpuTime, 0) * 1000;
  };
}
