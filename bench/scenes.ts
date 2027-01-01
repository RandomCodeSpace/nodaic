// Complete pages: a scroll, an answer that grows, and the marks of running work.
import type { Page } from 'playwright';
import { openBrowser, openPage, processorOf } from './browser.ts';
import { rounds, type Results, type Values } from './rounds.ts';

/** A new browser for each round. */
async function inScene(
  address: string,
  scene: string,
  measure: (page: Page, processor: () => Promise<number>) => Promise<Values>,
): Promise<Values> {
  const browser = await openBrowser();
  try {
    const page = await openPage(browser, `${address}?scene=${encodeURIComponent(scene)}`);
    await page.waitForSelector('.nd-message, .plain');
    await page.waitForTimeout(700);
    return await measure(page, await processorOf(browser));
  } finally {
    await browser.close();
  }
}

/** 150 steps of 100 pixels, one each 33.3 ms. */
export const scroll = (address: string): Promise<Results> =>
  rounds(['Conversation'], () =>
    inScene(address, 'scroll', async (page, processor) => {
      await page.mouse.move(600, 300);
      const start = await processor();
      const late = await page.evaluate(async () => {
        const view = document.querySelector('.nd-conversation-view');
        if (!view) throw new Error('Nothing to scroll');
        const step = 1000 / 30;
        let over = 0;
        for (let index = 0; index < 150; index += 1) {
          const begin = performance.now();
          view.scrollBy(0, index < 75 ? -100 : 100);
          await new Promise((done) => {
            requestAnimationFrame(() => {
              const { port1, port2 } = new MessageChannel();
              port1.addEventListener('message', done, { once: true });
              port1.start();
              port2.postMessage(0);
            });
          });
          const time = performance.now() - begin;
          if (time > step) over += 1;
          await new Promise((done) => {
            setTimeout(done, Math.max(0, step - time));
          });
        }
        return over;
      });
      return { 'ms for a picture': ((await processor()) - start) / 150, 'late pictures': late };
    }),
  );

const ways: Record<string, { scene: string; follow: boolean }> = {
  'plain HTML': { scene: 'grow plain', follow: true },
  Conversation: { scene: 'grow', follow: true },
  'Conversation, not at the end': { scene: 'grow', follow: false },
};
/** The work of the browser in a trace, and its name in the table. */
const works: Record<string, string> = {
  FunctionCall: 'script',
  UpdateLayoutTree: 'style',
  Layout: 'layout',
  PrePaint: 'prepaint',
  Paint: 'paint',
  Layerize: 'layerize',
  Commit: 'commit',
};

interface Trace {
  traceEvents: { name: string; tdur?: number }[];
}

/** An answer that gets two words ten times a second. All values are milliseconds for each second. */
export const grow = (address: string): Promise<Results> =>
  rounds(Object.keys(ways), (name) => {
    const { scene, follow } = ways[name] ?? { scene: name, follow: true };
    return inScene(address, scene, async (page, processor) => {
      await page.evaluate((toEnd) => {
        const text = 'The answer grows while a person reads it and the page keeps its place.'.split(' ');
        const answer = document.querySelector('[data-grow]');
        const view = document.querySelector('.nd-conversation-view, .plain');
        let index = 0;
        setInterval(() => {
          if (index % 12 === 11) answer?.append(document.createElement('p'));
          else
            answer?.lastElementChild?.append(
              `${text[index % text.length] ?? ''} ${text[(index * 7) % text.length] ?? ''} `,
            );
          index += 1;
          if (toEnd && view) view.scrollTop = view.scrollHeight;
        }, 100);
      }, follow);
      await page.waitForTimeout(300);
      const start = await processor();
      await page.waitForTimeout(2000);
      const values: Values = { all: ((await processor()) - start) / 2 };
      const browser = page.context().browser();
      if (!browser) throw new Error('No browser');
      await browser.startTracing(page, {
        categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline'],
      });
      await page.waitForTimeout(1000);
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the format of Chromium
      const { traceEvents } = JSON.parse((await browser.stopTracing()).toString()) as Trace;
      values['pictures'] = traceEvents.filter(({ name: event }) => event === 'Layerize').length;
      for (const work of Object.values(works)) values[work] = 0;
      for (const { name: event, tdur = 0 } of traceEvents) {
        const work = works[event];
        if (work) values[work] = (values[work] ?? 0) + tdur / 1000;
      }
      return values;
    });
  });

/** A page that does nothing else. */
export const marks = (address: string): Promise<Results> =>
  rounds(['no mark', 'one spinner', '20 spinners', 'waiting message'], (scene) =>
    inScene(address, scene, async (page, processor) => {
      const start = await processor();
      await page.waitForTimeout(2500);
      return { 'ms for each second': ((await processor()) - start) / 2.5 };
    }),
  );
