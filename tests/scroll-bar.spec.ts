import { expect, test, type Locator, type Page } from '@playwright/test';

// The bars of a real page with a real pointer.
test.use({
  baseURL: `http://localhost:${process.env['DOCS_PORT'] ?? '4181'}`,
  viewport: { width: 1280, height: 600 },
});
test.describe.configure({ mode: 'parallel' });

const list = '.nd-conversation-view';
/** The first example with a list that is longer than its place */
const long = async (page: Page): Promise<Locator> => {
  await expect(page.locator(list).first()).toBeAttached();
  const at = await page
    .locator(list)
    .evaluateAll((all) => all.findIndex((view) => view.scrollHeight > view.clientHeight + 200));
  return page.locator(list).nth(at);
};
const place = (view: Locator): Promise<number> =>
  view.evaluate((each) => each.scrollTop / (each.scrollHeight - each.clientHeight));

async function open(page: Page): Promise<{ view: Locator; x: number; y: number; height: number }> {
  await page.goto('/nodaic/chat/conversation/');
  const view = await long(page);
  await view.scrollIntoViewIfNeeded();
  const box = await view.boundingBox();
  if (!box) throw new Error('No list');
  return { view, x: box.x + box.width - 4, y: box.y, height: box.height };
}

test('a pointer takes the bar and pulls the content', async ({ page, browserName }) => {
  test.skip(browserName === 'firefox', 'The Firefox of the test hides its bars');
  const bar = await open(page);
  await bar.view.evaluate((view) => view.scrollTo(0, view.scrollHeight));
  await expect.poll(() => place(bar.view)).toBeGreaterThan(0.99);
  // The bar is away while the content moves.
  await expect(page.locator('[data-nd-scrolls="now"]')).toHaveCount(0);
  await page.mouse.move(bar.x, bar.y + bar.height - 14);
  await page.mouse.down();
  await page.mouse.move(bar.x - 80, bar.y + bar.height / 2, { steps: 6 });
  await expect.poll(() => place(bar.view)).toBeLessThan(0.8);
  await page.mouse.move(bar.x, bar.y, { steps: 6 });
  await page.mouse.up();
  await expect.poll(() => place(bar.view)).toBeLessThan(0.05);
});

test('the bar of the page has the mark too', async ({ page, browserName }) => {
  test.skip(browserName === 'firefox', 'It has a thin bar');
  // In a small window, the page itself scrolls.
  await page.setViewportSize({ width: 700, height: 600 });
  await page.goto('/nodaic/policy/');
  await expect(page.locator('html')).toHaveAttribute('data-nd-bars', '');
  const clip = { x: 692, y: 0, width: 8, height: 600 };
  const quiet = await page.screenshot({ clip });
  await page.mouse.move(350, 300);
  await page.mouse.wheel(0, 300);
  await expect(page.locator('body')).toHaveAttribute('data-nd-scrolls', '');
  expect((await page.screenshot({ clip })).equals(quiet)).toBe(false);
  await expect(page.locator('[data-nd-scrolls]')).toHaveCount(0);
  await expect.poll(async () => (await page.screenshot({ clip })).equals(quiet)).toBe(true);
  // A press on its bar moves it too.
  await page.mouse.move(696, 580);
  await page.mouse.down();
  await expect(page.locator('body')).toHaveAttribute('data-nd-scrolls', '');
  await page.mouse.up();
});

const size = (page: Page): Promise<string> =>
  page.evaluate((name) => {
    const part = document.querySelector(name);
    if (!part) return '';
    const style = getComputedStyle(part, '::-webkit-scrollbar');
    return `${style.width} ${getComputedStyle(part).scrollbarWidth}`;
  }, list);

test('a phone and a person who wants more contrast keep the bar of the browser', async ({
  browser,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Only Chromium can say these settings here');
  const all: string[] = [];
  for (const options of [
    {},
    { hasTouch: true, isMobile: true },
    { forcedColors: 'active' as const },
    { contrast: 'more' as const },
  ]) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 600 }, ...options });
    const { view } = await open(page);
    all.push(await size(page));
    await expect(page.locator('[data-nd-scrolls]')).toHaveCount(0);
    // The mark is only for a person.
    await view.evaluate((each) => {
      each.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
      each.scrollBy(0, -60);
    });
    await page.waitForTimeout(100);
    // There is no work for a bar that Nodaic does not draw.
    await expect(page.locator('[data-nd-scrolls]')).toHaveCount(all.length === 1 ? 1 : 0);
    await page.close();
  }
  expect(all).toEqual(['8px auto', 'auto auto', 'auto auto', 'auto auto']);
});
