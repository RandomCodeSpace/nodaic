import { expect, test as base, type Locator, type Page } from '@playwright/test';

/** Fails if the page breaks its content policy, throws an error or writes a warning. */
const test = base.extend<{ quiet: undefined }>({
  quiet: [
    async ({ page }, use) => {
      const faults: string[] = [];
      page.on('pageerror', (error) => faults.push(error.message));
      page.on('console', (message) => {
        if (['error', 'warning'].includes(message.type())) faults.push(message.text());
      });
      await page.addInitScript(() => {
        document.addEventListener('securitypolicyviolation', (event) =>
          console.error(event.violatedDirective, event.blockedURI),
        );
      });
      await use(undefined);
      expect(faults).toEqual([]);
    },
    { auto: true },
  ],
});

const site = `http://localhost:${process.env['DOCS_PORT'] ?? '4181'}/nodaic/graph/`;

/** Scrolls to an example and waits until it can move. */
async function example(page: Page, name: string): Promise<Locator> {
  await page.goto(site);
  const graph = page.locator('.docs-example', { hasText: 'Code' }).filter({
    has: page.locator(`[data-example$="/${name}.tsx"]`),
  });
  await graph.scrollIntoViewIfNeeded();
  await expect(graph.locator('.nd-graph-live[data-ready]')).toBeVisible();
  return graph;
}

async function middle(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await locator.boundingBox();
  if (!box) throw new Error('The element has no place.');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test('the plain wheel scrolls the page, and Ctrl with the wheel zooms', async ({ page }) => {
  const graph = await example(page, 'first');
  const percent = graph.getByTitle('Zoom to 100%');
  await expect(percent).toHaveText('100%');
  const { x, y } = await middle(graph.locator('.nd-graph'));
  const top = async (): Promise<number> => (await graph.boundingBox())?.y ?? 0;
  const before = await top();
  await page.mouse.move(x, y - 120);
  await page.mouse.wheel(0, 60);
  await expect.poll(top).toBeLessThan(before);
  await expect(percent).toHaveText('100%');
  await expect(graph.locator('.nd-graph-hint')).toHaveCSS('opacity', '1');

  // The hint has the key of the system.
  const key = (await page.evaluate(() => navigator.userAgent.includes('Mac'))) ? 'Meta' : 'Control';
  await page.waitForTimeout(300);
  const after = await top();
  await page.keyboard.down(key);
  await page.mouse.wheel(0, -100);
  await expect(percent).not.toHaveText('100%');
  await page.keyboard.up(key);
  expect(await top()).toBe(after);
});

test('a drag with the mouse moves a node, and the application can take it back', async ({ page }) => {
  const graph = await example(page, 'edit');
  const node = graph.locator('.react-flow__node[data-id="mail"]');
  const from = await middle(node);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y + 60, { steps: 20 });
  await page.mouse.up();
  await expect.poll(async () => Math.round((await middle(node)).y - from.y)).toBeGreaterThan(50);
  await graph.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(async () => Math.round((await middle(node)).y - from.y)).toBe(0);
});

test('the zoom does not move if the user wants less movement', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const graph = await example(page, 'first');
  const steps = await graph.locator('.nd-graph').evaluate(async (element) => {
    const percent = element.querySelector('.nd-graph-percent');
    const seen = new Set<string | null>();
    element.querySelector<HTMLElement>('.nd-graph-percent + button')?.click();
    for (let index = 0; index < 20; index++) {
      seen.add(percent?.textContent ?? null);
      await new Promise((done) => requestAnimationFrame(done));
    }
    return [...seen];
  });
  expect(steps.length).toBeLessThanOrEqual(2);
  expect(steps.at(-1)).toBe('125%');
});

test('the graph is visible with the colors of the system', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari has no forced colors.');
  await page.emulateMedia({ forcedColors: 'active' });
  const graph = await example(page, 'first');
  const node = graph.locator('.nd-graph-live .nd-graph-node').first();
  await expect(node).toHaveCSS('border-top-width', '1px');
  await expect(graph.locator('.nd-graph-live .nd-graph-node[data-selected]')).toHaveCSS(
    'border-top-width',
    '3px',
  );
});

test('the canvas follows the scheme and the contrast mode of the system', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'One browser is sufficient for the events of the system.');
  await page.emulateMedia({ colorScheme: 'light' });
  const graph = await example(page, 'large');
  const ink = (): Promise<string> =>
    graph.locator('.nd-graph-cover').evaluate((element) => {
      if (!(element instanceof HTMLCanvasElement)) return '';
      // Chromium writes a warning if a test reads the canvas of the page itself several times.
      const copy = new OffscreenCanvas(element.width, element.height).getContext('2d', {
        willReadFrequently: true,
      });
      copy?.drawImage(element, 0, 0);
      const data = copy?.getImageData(0, 0, element.width, element.height).data;
      return String(data?.reduce((sum, value) => sum + value, 0));
    });
  await expect.poll(ink).not.toBe('0');
  const light = await ink();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(ink).not.toBe(light);
  const dark = await ink();
  await page.emulateMedia({ colorScheme: 'dark', forcedColors: 'active' });
  await expect.poll(ink).not.toBe(dark);
});

test('several graphs start without an error of a ResizeObserver', async ({ page }) => {
  // A busy computer runs the effects of React late. Then they can run in the callback of an observer.
  await page.addInitScript(() => {
    // oxlint-disable-next-line typescript/unbound-method -- it is called with its port below
    const post = MessagePort.prototype.postMessage;
    MessagePort.prototype.postMessage = function late(this: MessagePort, ...rest: [unknown]) {
      setTimeout(() => post.apply(this, rest), Math.random() * 60);
    };
    const errors: string[] = [];
    Object.assign(window, { errors });
    window.addEventListener('error', (event) => errors.push(event.message));
  });
  await example(page, 'first');
  // This graph has a new size in each frame, so its observers always run.
  await page.locator('[data-example$="/first.tsx"] .nd-graph').evaluate((graph) => {
    let count = 0;
    const step = (): void => {
      count++;
      if (graph instanceof HTMLElement) graph.style.inlineSize = `calc(100% - ${String(count % 2)}px)`;
      requestAnimationFrame(step);
    };
    step();
  });
  for (const stage of await page.locator('[data-example]').all()) {
    await stage.evaluate((element) => element.scrollIntoView());
    await expect(stage.locator('.nd-graph-live[data-ready]')).toBeAttached();
  }
  expect(await page.evaluate(() => Reflect.get(window, 'errors'))).toEqual([]);
});

test.describe('with two fingers', () => {
  test.use({ hasTouch: true });
  test.skip(({ browserName }) => browserName !== 'chromium', 'Only Chromium can send two touches.');

  for (const name of ['a node', 'empty space'] as const)
    test(`a pinch on ${name} zooms`, async ({ page }) => {
      const graph = await example(page, 'edit');
      const percent = graph.getByTitle('Zoom to 100%');
      const zoom = async (): Promise<number> => Number.parseInt((await percent.textContent()) ?? '', 10);
      const before = await zoom();
      const place = await middle(graph.locator('.react-flow__node[data-id="check"]'));
      const [x, y] = name === 'a node' ? [place.x, place.y] : [place.x, place.y - 90];
      const client = await page.context().newCDPSession(page);
      const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', half: number) =>
        client.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [-half, half].map((dx, id) => ({ x: x + dx, y, id })),
        });
      await touch('touchStart', 30);
      for (let half = 32; half <= 60; half += 2) await touch('touchMove', half);
      await touch('touchEnd', 0);
      expect(await zoom()).toBeGreaterThan(before * 1.5);
    });
});

test('5,000 nodes start fast and stay out of the page', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium tells the script time.');
  await page.goto(site, { waitUntil: 'networkidle' });
  const client = await page.context().newCDPSession(page);
  await client.send('Performance.enable');
  const script = async (): Promise<number> => {
    const { metrics } = await client.send('Performance.getMetrics');
    return 1000 * (metrics.find(({ name }) => name === 'ScriptDuration')?.value ?? Number.NaN);
  };
  const graph = page.locator('[data-example$="/large.tsx"]');
  const before = await script();
  await graph.scrollIntoViewIfNeeded();
  await expect(graph.locator('.nd-graph-live[data-ready]')).toBeVisible();
  const time = (await script()) - before;
  test.info().annotations.push({ type: 'script time', description: `${time.toFixed(0)} ms` });
  // It is about 100 ms on a computer from 2024. A graph without the window needs more than 1 s.
  expect(time).toBeLessThan(600);
  expect(await graph.locator('.nd-graph-live *').count()).toBeLessThan(150);
  await graph.getByTitle('Zoom to 100%').click();
  await expect(graph.locator('.nd-graph-cover')).toBeHidden();
  await expect.poll(() => graph.locator('.react-flow__node').count()).toBeGreaterThan(5);
  expect(await graph.locator('*').count()).toBeLessThan(2000);
});
