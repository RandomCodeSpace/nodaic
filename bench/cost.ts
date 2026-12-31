// What one more component costs, from 200 of them.
import type { Page } from 'playwright';
import { openBrowser, openPage, processorOf } from './browser.ts';
import type { Bench } from './page.tsx';
import { rounds, type Results } from './rounds.ts';

declare global {
  interface Window {
    bench: Bench;
  }
}

const usualCount = 200;
/** The page does not get more elements than this, so a large component has fewer copies. */
const mostElements = 10_000;
const changes = 10;

/** Without names, the run measures these. They are most of an application. */
const usual = [
  'plain button',
  'plain text',
  'Button',
  'IconButton',
  'Tooltip',
  'Dot',
  'Tag',
  'Row',
  'ListItem',
  'Menu',
  'Tabs',
  'Field',
  'Select',
  'Checkbox',
  'Switch',
  'Table',
  'DataTable',
  'Prose',
  'CodeBlock',
  'Message',
  'Message of a user',
  'Step',
  'TurnLine',
  'Composer',
];

/** After the pictures of the last change. */
const drawn = (page: Page): Promise<void> =>
  page.evaluate(
    () =>
      new Promise((done) => {
        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 30)));
      }),
  );

export async function cost(
  address: string,
  only: readonly string[],
  part?: [number, number],
): Promise<Results> {
  const browser = await openBrowser();
  try {
    const page = await openPage(browser, address);
    const known = await page.evaluate(() => window.bench.names);
    const unknown = only.filter((name) => !known.includes(name));
    if (unknown.length > 0) throw new Error(`No component has the name ${unknown.join(', ')}.`);
    const [index, parts] = part ?? [1, 1];
    const all = only.length > 0 ? only : part ? known : usual;
    const names = all.filter((_, place) => place % parts === index - 1);

    const processor = await processorOf(browser);
    const session = await page.context().newCDPSession(page);
    await session.send('Performance.enable');
    const memory = async (): Promise<number> => {
      await session.send('HeapProfiler.collectGarbage');
      const { metrics } = await session.send('Performance.getMetrics');
      return metrics.find(({ name }) => name === 'JSHeapUsedSize')?.value ?? 0;
    };
    return await rounds(names, async (name) => {
      const elements = await page.evaluate((which) => {
        window.bench.draw(which, 1);
        const count = document.querySelectorAll('#app *').length;
        window.bench.draw(null, 0);
        return count;
      }, name);
      const many = Math.min(usualCount, Math.floor(mostElements / elements));
      await drawn(page);
      const memoryBefore = await memory();
      const before = await processor();
      const [script = 0, style = 0, layout = 0] = await page.evaluate(
        ([which, count]) => {
          const times = [performance.now()];
          window.bench.draw(which, count);
          times.push(performance.now());
          // A question for a style calculates all of them, and one for a size makes the layout.
          getComputedStyle(document.querySelector('#app *:last-child') ?? document.body).getPropertyValue(
            'color',
          );
          times.push(performance.now());
          document.body.getBoundingClientRect();
          times.push(performance.now());
          return times.slice(1).map((time, place) => time - (times[place] ?? 0));
        },
        [name, many] as const,
      );
      await drawn(page);
      const after = await processor();
      const used = (await memory()) - memoryBefore;
      const beforeChanges = await processor();
      await page.evaluate(
        async ([which, count, times]) => {
          for (let change = 1; change <= times; change += 1) {
            window.bench.draw(which, count, change);
            await new Promise((done) => {
              requestAnimationFrame(() => setTimeout(done));
            });
          }
        },
        [name, many, changes] as const,
      );
      const afterChanges = await processor();
      const one = 1000 / many;
      return {
        'script µs': script * one,
        'style µs': style * one,
        'layout µs': layout * one,
        'draw µs': (after - before) * one,
        'change ms': (afterChanges - beforeChanges) / changes,
        kB: used / 1024 / many,
      };
    });
  } finally {
    await browser.close();
  }
}
