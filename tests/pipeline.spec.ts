import { AxeBuilder } from '@axe-core/playwright';
import { expect } from '@playwright/test';
import { looks, test } from './quiet.ts';

test('the page has a strict content policy and server HTML', async ({ request }) => {
  const answer = await request.get('/');
  expect(answer.headers()['content-security-policy']).toContain("style-src 'self'");
  const html = await answer.text();
  expect(html).toContain('Release 2.4.0');
  expect(html).toContain('Waits for 2 steps');
  expect(html).not.toMatch(/\sstyle=|<style/);
});

for (const { look, scheme } of looks) {
  test(`${look} ${scheme} has no accessibility fault`, async ({ page }) => {
    await page.goto(`/?look=${look}&scheme=${scheme}`);
    await expect(page.locator('html')).toHaveAttribute('data-nd-look', look);
    await expect(page.getByRole('application', { name: 'Steps of the pipeline' })).toBeVisible();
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
  await expect(page.getByRole('link', { name: 'Runs' })).toHaveCSS('color', 'rgb(193, 198, 200)');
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
  // With a mouse, the page has a bar beside it, at the right or at the left. It is as wide as the browser makes it.
  const right = await page.evaluate(() => document.documentElement.getBoundingClientRect().right);
  expect([390, right]).toContain((box?.x ?? 0) + (box?.width ?? 0));
});

test('each popup opens without a fault of the content policy', async ({ page }) => {
  // The test fails on each violation and on each error in the console.
  await page.goto('/');
  await page.getByRole('button', { name: 'Run actions' }).click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toBeHidden();

  await page.getByRole('button', { name: 'Run again' }).hover();
  await expect(page.getByRole('tooltip')).toHaveText('Starts all steps again');

  await page.getByRole('combobox', { name: 'Branch' }).click();
  await page.getByRole('option', { name: /next/ }).click();
  await expect(page.getByRole('combobox', { name: 'Branch' })).toHaveValue('next');

  await page.getByRole('button', { name: 'Publish 2.4.0' }).click();
  await expect(page.getByRole('dialog', { name: 'Publish 2.4.0' })).toBeVisible();
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Publish 2.4.0' })).toBeHidden();
  await expect(page.getByRole('region', { name: 'Notifications' })).toContainText('is published');
});

for (const { look, scheme } of looks) {
  test(`${look} ${scheme} has no accessibility fault in an open dialog`, async ({ page }) => {
    await page.goto(`/?look=${look}&scheme=${scheme}`);
    await page.getByRole('button', { name: 'Publish 2.4.0' }).click();
    // It fades in, and axe measures the color of that moment.
    const moves = (): Promise<boolean> =>
      page.evaluate(
        () =>
          document.querySelector('[data-starting-style]') !== null ||
          document
            .getAnimations()
            .some(({ effect, playState }) => playState === 'running' && effect?.getTiming().iterations === 1),
      );
    await expect.poll(moves).toBe(false);
    await expect(page.getByRole('dialog')).toHaveCSS('opacity', '1');
    const { violations } = await new AxeBuilder({ page })
      // Base UI puts empty elements with a role around a dialog in Safari. They only send the focus back.
      .exclude('[data-base-ui-focus-guard]')
      .analyze();
    expect(
      violations.flatMap(({ id, nodes }) =>
        nodes.map((node) => `${id}: ${node.html} ${node.failureSummary ?? ''}`),
      ),
    ).toEqual([]);
  });
}

test('the page works before its script starts', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.getByRole('table', { name: 'Runs of this pipeline' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Steps of the pipeline' })).toBeVisible();
  await page.getByText('Skipped').click();
  await expect(page.getByRole('checkbox', { name: 'Skipped' })).toBeChecked();
  await context.close();
});
