import { readFile } from 'node:fs/promises';
import { AxeBuilder } from '@axe-core/playwright';
import { expect } from '@playwright/test';
import { looks, test } from './quiet.ts';

test('the server HTML has the first rows and no styles', async ({ request }) => {
  const html = await (await request.get('/runs.html')).text();
  expect(html).toContain('#50000');
  expect(html).toContain('December 2026');
  expect(html).not.toMatch(/\sstyle=|<style/);
});

for (const { look, scheme } of looks) {
  test(`${look} ${scheme} has no accessibility fault`, async ({ page }) => {
    await page.goto(`/runs.html?look=${look}&scheme=${scheme}`);
    await expect(page.locator('html')).toHaveAttribute('data-nd-look', look);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html).join(' ')}`)).toEqual(
      [],
    );
  });
}

for (const width of [320, 768, 1440]) {
  test(`has no horizontal scroll at ${String(width)} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.goto('/runs.html?look=transit');
    await expect(page.locator('table').first()).toHaveCSS('table-layout', 'fixed');
    const wide = await page.evaluate(() =>
      [document.documentElement, ...document.querySelectorAll('.nd-table')]
        .filter((element) => element.scrollWidth > element.clientWidth)
        .map((element) => `${element.className}: ${String(element.scrollWidth)}`),
    );
    expect(wide).toEqual([]);
  });
}

test('the popups obey the content policy', async ({ page }) => {
  await page.goto('/runs.html');
  await page.getByRole('button', { name: 'Open calendar' }).first().click();
  await page.getByRole('button', { name: 'Last 7 days' }).click();
  await expect(page.getByRole('textbox', { name: 'Start' })).toHaveValue('23/12/2026');
  await expect(page.getByRole('status').first()).toHaveText('280 rows');
  await page.getByRole('button', { name: 'Filters' }).first().click();
  await page.getByRole('checkbox', { name: /Failed/ }).click();
  await page.keyboard.press('Escape');
  await page
    .getByRole('button', { name: /^Actions for/ })
    .first()
    .click();
  await expect(page.getByRole('menuitem', { name: 'Run again' })).toBeVisible();
});

test('a long list scrolls to its end, and the file has all rows', async ({ page }) => {
  await page.goto('/runs.html');
  const list = page.getByRole('region', { name: 'All runs' });
  await expect(async () => {
    await list.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
    await expect(list.getByRole('rowheader', { name: '#1', exact: true })).toBeInViewport({ timeout: 200 });
  }).toPass();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export CSV' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('runs.csv');
  const text = await readFile(await download.path(), 'utf8');
  expect(text.split('\r\n')).toHaveLength(50_001);
  expect(text.startsWith('\uFEFF"Run","Pipeline"')).toBe(true);
});

test('the controls are large enough for a finger', async ({ browser, browserName }) => {
  test.skip(browserName === 'firefox', 'Playwright has no phone with Firefox.');
  const context = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 800 },
  });
  const page = await context.newPage();
  await page.goto('/runs.html');
  await expect(page.locator('table').first()).toHaveCSS('table-layout', 'fixed');
  const small = await page.evaluate(() =>
    [
      ...document.querySelectorAll(
        'button, .nd-data-table label, input:not([type=checkbox], [type=hidden]), select',
      ),
    ]
      .map((element) => ({
        name: element.ariaLabel ?? element.textContent,
        height: element.getBoundingClientRect().height,
      }))
      .filter(({ height }) => height > 0 && height < 44),
  );
  expect(small).toEqual([]);
  await context.close();
});

test('the page works before its script starts', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/runs.html');
  await expect(page.getByRole('rowheader', { name: '#50000' }).first()).toBeVisible();
  await context.close();
});
