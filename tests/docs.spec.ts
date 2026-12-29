import { AxeBuilder } from '@axe-core/playwright';
import { expect, test as base } from '@playwright/test';

const test = base.extend<{ quiet: undefined }>({
  quiet: [
    async ({ page }, use) => {
      const faults: string[] = [];
      page.on('pageerror', (error) => faults.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error' || message.type() === 'warning') faults.push(message.text());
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

test.use({ baseURL: 'http://localhost:4181' });
const basePath = '/nodaic';
const paths = ['/', '/start/', '/looks/', '/components/button/', '/policy/', '/docs-as-code/'];

test('the site sends the policy, HTML, Markdown and a 404 page', async ({ request }) => {
  for (const url of paths) {
    const answer = await request.get(basePath + url);
    expect(answer.status()).toBe(200);
    expect(answer.headers()['content-security-policy']).toBe(
      "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; require-trusted-types-for 'script'",
    );
    const html = await answer.text();
    expect(html).toContain('rel="canonical" href="https://randomcodespace.github.io/nodaic' + url + '"');
    expect(html).toContain('http-equiv="Content-Security-Policy"');
    expect(html.split('</head>')[0]).not.toContain('frame-ancestors');
    expect(html).not.toMatch(/\sstyle=|<style|<script(?![^>]* src=)/);
    expect(
      await (await request.get(basePath + (url === '/' ? '/index.md' : url.slice(0, -1) + '.md'))).text(),
    ).toContain('title:');
  }
  const missing = await request.get(basePath + '/wrong/');
  expect(missing.status()).toBe(404);
  expect(await missing.text()).toContain('Page not found');
});

for (const look of ['paper', 'transit'] as const) {
  for (const scheme of ['light', 'dark'] as const) {
    test(look + ' ' + scheme + ' passes axe', async ({ page }) => {
      await page.goto(basePath + '/');
      const name = { paper: 'Paper', transit: 'Transit', light: 'Light', dark: 'Dark' };
      await page.getByRole('radio', { name: name[look] }).check();
      await page.getByRole('radio', { name: name[scheme] }).check();
      for (const url of paths) {
        await page.goto(basePath + url);
        await expect(page.locator('html')).toHaveAttribute('data-nd-look', look);
        await expect(page.locator('html')).toHaveAttribute('data-nd-scheme', scheme);
        await page.evaluate(() => document.fonts.ready.then(() => true));
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(
          violations.map((v) => [v.id, v.nodes.map((n) => n.html)]),
          url,
        ).toEqual([]);
      }
    });
  }
}

test('search loads on demand and works from the keyboard', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.goto(basePath + '/docs-as-code/');
  expect(requests.filter((url) => /search.json|find-|island-/.test(url))).toEqual([]);
  await page.keyboard.press('/');
  const input = page.getByRole('searchbox');
  await expect(input).toBeFocused();
  await input.fill('button');
  const result = page.getByRole('dialog').getByRole('link').first();
  await expect(result).toHaveText('Button');
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  expect(requests.filter((url) => url.endsWith('/search.json'))).toHaveLength(1);
  await page.keyboard.press('Escape');
  await expect(input).toBeHidden();
  await page.keyboard.press('Control+k');
  await page.keyboard.press('ArrowDown');
  await expect(result).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/components\/button\/$/);
});

test('each example runs when it comes into view', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 450 });
  const scripts: string[] = [];
  page.on('request', (r) => scripts.push(r.url()));
  await page.goto(basePath + '/components/button/', { waitUntil: 'networkidle' });
  expect(scripts.some((url) => url.includes('/save-'))).toBe(false);
  const count = page.getByRole('button', { name: /Add one/ });
  await count.click();
  await expect(count).toHaveText('Add one (1)');
  const save = page.getByRole('button', { name: /^Sav/ });
  const loaded = page.waitForResponse(/\/save-.*\.js/);
  await save.scrollIntoViewIfNeeded();
  await loaded;
  await expect(async () => {
    await save.click();
    await expect(save).toHaveText('Saving…', { timeout: 300 });
  }).toPass({ timeout: 5000 });
  await expect(count).toHaveText('Add one (1)');
});

test('the page fits at 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 });
  for (const path of paths) {
    await page.goto(basePath + path, { waitUntil: 'networkidle' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(320);
  }
});

test('the site works without scripts', async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 320, height: 640 },
  });
  const page = await context.newPage();
  await page.goto('http://localhost:4181/nodaic/components/button/');
  await expect(page.getByRole('button', { name: 'Add one (0)' })).toBeVisible();
  await expect(page.getByRole('table', { name: 'ButtonProps' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Search' })).toBeHidden();
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('link', { name: 'Docs as code', exact: true }).click();
  await expect(page.getByRole('img', { name: 'Build the documentation' })).toBeVisible();
  await context.close();
});

test('the skip link and the section links work from the keyboard', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 1280, height: 560 });
  await page.goto(basePath + '/docs-as-code/');
  const skip = page.getByText('Skip to content');
  // Safari goes to links with the Tab key only if the user turns that on.
  if (browserName === 'webkit') await skip.focus();
  else await page.keyboard.press('Tab');
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('article')).toBeFocused();
  const link = page
    .getByRole('navigation', { name: 'On this page' })
    .getByRole('link', { name: 'Add a page' });
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(link).toHaveAttribute('aria-current', 'location');
  // The text scrolls below the bar. The page itself stays.
  expect(await page.evaluate(() => document.scrollingElement?.scrollTop)).toBe(0);
});

test('the copy button copies the example source', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: (text: string) => {
          document.documentElement.dataset.copied = text;
          return Promise.resolve();
        },
      },
    });
  });
  await page.goto(basePath + '/components/button/', { waitUntil: 'networkidle' });
  await page.getByText('Code', { exact: true }).first().click();
  await page.getByRole('button', { name: 'Copy' }).first().click();
  await expect(page.locator('html')).toHaveAttribute('data-copied', /export default function Count/);
});
