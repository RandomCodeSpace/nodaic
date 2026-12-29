import { AxeBuilder } from '@axe-core/playwright';
import { expect, test as base } from '@playwright/test';

/** Fails if the page breaks its content policy, throws an error or writes a warning. */
const test = base.extend<{ quiet: undefined }>({
  quiet: [
    async ({ page }, use) => {
      const faults: string[] = [];
      page.on('console', (message) => {
        if (['error', 'warning'].includes(message.type())) faults.push(message.text());
      });
      page.on('pageerror', (error) => faults.push(error.message));
      await page.addInitScript(() => {
        document.addEventListener('securitypolicyviolation', (event) => {
          console.error(`Content policy: ${event.violatedDirective} ${event.sourceFile} ${event.sample}`);
        });
      });
      await use(undefined);
      expect(faults).toEqual([]);
    },
    { auto: true },
  ],
});

const looks = ['paper', 'transit'].flatMap((look) => ['light', 'dark'].map((scheme) => ({ look, scheme })));

test('the page has a strict content policy and server HTML', async ({ request }) => {
  const answer = await request.get('/');
  expect(answer.headers()['content-security-policy']).toContain("style-src 'self'");
  const html = await answer.text();
  expect(html).toContain('Release 2.4.0');
  expect(html).not.toMatch(/\sstyle=|<style/);
});

for (const { look, scheme } of looks) {
  test(`${look} ${scheme} has no accessibility fault`, async ({ page }) => {
    await page.goto(`/?look=${look}&scheme=${scheme}`);
    await expect(page.locator('html')).toHaveAttribute('data-nd-look', look);
    await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html).join(' ')}`)).toEqual(
      [],
    );
  });
}

test('the bar of Transit is black in the light scheme', async ({ page }) => {
  await page.goto('/?look=transit&scheme=light');
  await expect(page.getByRole('banner')).toHaveCSS('background-color', 'rgb(11, 13, 14)');
  await expect(page.getByRole('link', { name: 'Runs' })).toHaveCSS('color', 'rgb(197, 203, 205)');
});

for (const width of [320, 768, 1440]) {
  for (const look of ['paper', 'transit']) {
    test(`${look} has no horizontal scroll at ${String(width)} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });
      await page.goto(`/?look=${look}`);
      const [scroll, client] = await page.evaluate(() => {
        const root = document.documentElement;
        return [root.scrollWidth, root.clientWidth] as const;
      });
      expect(scroll).toBeLessThanOrEqual(client);
    });
  }
}

test('the navigation is a drawer on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/');
  const link = page.getByRole('link', { name: /Nightly build/ });
  await expect(link).toBeHidden();
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(link).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(link).toBeHidden();
});

test('an open drawer closes when the window gets wide', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator(':popover-open')).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Nightly build/ })).toBeVisible();
});

test('the last row of the table can be reached on a low screen', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 400 });
  await page.goto('/');
  const cell = page.getByRole('rowheader', { name: '#1478' });
  await cell.scrollIntoViewIfNeeded();
  await expect(cell).toBeInViewport({ ratio: 1 });
});

test('the start and the end change places from right to left', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/');
  await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
  await page.getByRole('button', { name: 'Open navigation' }).click();
  const box = await page.locator('.nd-shell-rail').boundingBox();
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBe(390);
});

test('the page works before its script starts', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.getByRole('table', { name: 'Runs of this pipeline' })).toBeVisible();
  await page.getByText('Skipped').click();
  await expect(page.getByRole('checkbox', { name: 'Skipped' })).toBeChecked();
  await context.close();
});
