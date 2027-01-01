import { globSync } from 'node:fs';
import { AxeBuilder } from '@axe-core/playwright';
import { expect, test as base, type Page } from '@playwright/test';
import { cutEdges } from '../packages/ui/tests/cut-edges.ts';

const test = base.extend<{ quiet: undefined }>({
  quiet: [
    async ({ page }, use) => {
      const faults: string[] = [];
      page.on('pageerror', (error) => faults.push(error.message));
      page.on('console', (message) => {
        // Firefox gives this advice if the page scrolls below an open popup.
        if (message.text().includes('scroll-linked positioning effect')) return;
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

const origin = `http://localhost:${process.env['DOCS_PORT'] ?? '4181'}`;
test.use({ baseURL: origin });
// The pages do not depend on each other.
test.describe.configure({ mode: 'parallel' });
const basePath = '/nodaic';
const paths = [
  '/',
  '/start/',
  '/looks/',
  '/graph/',
  '/components/actions/button/',
  '/policy/',
  '/docs-as-code/',
];

// These pages have the test in each look and scheme. Each other page has it in one of them.
const fixed = new Set(paths);
const built = globSync('**/index.html', { cwd: 'site/out' })
  .map((file) => '/' + file.replaceAll('\\', '/').replace(/index\.html$/, ''))
  .toSorted();
const combinations = (['paper', 'transit'] as const).flatMap((look) =>
  (['light', 'dark'] as const).map((scheme) => ({ look, scheme })),
);

/**
 * A `Shell` or a `Workspace` in an example is a `main` and an `aside` inside the `main` of the site. An application has
 * only this frame. These rules are about that nesting.
 */
const frame = [
  'landmark-complementary-is-top-level',
  'landmark-main-is-top-level',
  'landmark-no-duplicate-main',
  'landmark-unique',
];
const nested: Record<string, readonly string[]> = {
  '/components/layout/resize-handle/': frame,
  '/components/layout/shell/': frame,
  '/components/layout/viewer-place/': frame,
  '/components/layout/workspace/': frame,
};

/** Each example starts when it comes into view. */
async function start(page: Page) {
  for (const stage of await page.locator('[data-example]').all()) await stage.scrollIntoViewIfNeeded();
  await page.waitForFunction(() =>
    [...document.querySelectorAll('[data-example]')].every((stage) =>
      Object.keys(stage).some((key) => key.startsWith('__reactContainer')),
    ),
  );
}

async function check(page: Page, url: string, { look, scheme }: (typeof combinations)[number]) {
  await page.goto(basePath + url);
  await expect(page.locator('html')).toHaveAttribute('data-nd-look', look);
  await expect(page.locator('html')).toHaveAttribute('data-nd-scheme', scheme);
  await start(page);
  await page.evaluate(() => document.fonts.ready.then(() => true));
  // axe reads a wrong background for a row of a list that scrolls outside the visible part of the page.
  const example = page.locator('[data-example]').first();
  if (await example.count()) await example.scrollIntoViewIfNeeded();
  if (page.context().browser()?.browserType().name() === 'chromium')
    expect(await page.evaluate(cutEdges, 'main'), url).toEqual([]);
  const { violations } = await new AxeBuilder({ page })
    .disableRules([...(nested[url] ?? [])])
    // A file has very many equal lines, and axe needs too much time for all of them.
    .exclude('.nd-listing-slice > :nth-child(n + 4)')
    .analyze();
  expect(
    violations.map((v) => [v.id, v.nodes.map((n) => n.html)]),
    url,
  ).toEqual([]);
}

async function choose(page: Page, { look, scheme }: (typeof combinations)[number]) {
  await page.addInitScript(
    (choice) => {
      localStorage.setItem('nd-look', choice.look);
      localStorage.setItem('nd-scheme', choice.scheme);
    },
    { look, scheme },
  );
}

test('the site sends the policy, HTML, Markdown and a 404 page', async ({ request }) => {
  expect(built.length).toBeGreaterThan(paths.length);
  for (const url of built) {
    const answer = await request.get(basePath + url);
    expect(answer.status(), url).toBe(200);
    expect(answer.headers()['content-security-policy']).toBe(
      "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; require-trusted-types-for 'script'",
    );
    const html = await answer.text();
    expect(html).toContain('rel="canonical" href="https://randomcodespace.github.io/nodaic' + url + '"');
    expect(html).toContain('http-equiv="Content-Security-Policy"');
    expect(html.split('</head>')[0]).not.toContain('frame-ancestors');
    expect(html, url).not.toMatch(/\sstyle=|<style|<script(?![^>]* src=)/);
    expect(
      await (await request.get(basePath + (url === '/' ? '/index.md' : url.slice(0, -1) + '.md'))).text(),
    ).toContain('title:');
  }
  const missing = await request.get(basePath + '/wrong/');
  expect(missing.status()).toBe(404);
  expect(await missing.text()).toContain('Page not found');
});

for (const combination of combinations) {
  test(combination.look + ' ' + combination.scheme + ' passes axe', async ({ page }) => {
    test.setTimeout(60_000);
    await choose(page, combination);
    for (const url of paths) await check(page, url, combination);
  });
}

built
  .filter((url) => !fixed.has(url))
  .forEach((url, index) => {
    const combination = combinations[index % combinations.length] ?? { look: 'paper', scheme: 'light' };
    test(url + ' passes axe in ' + combination.look + ' ' + combination.scheme, async ({ page }) => {
      await choose(page, combination);
      await check(page, url, combination);
    });
  });

test('search loads on demand and works from the keyboard', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.goto(basePath + '/docs-as-code/');
  expect(requests.filter((url) => /\/search\/|\/find\.js/.test(url))).toEqual([]);
  await page.keyboard.press('/');
  const input = page.getByRole('searchbox');
  await expect(input).toBeFocused();
  await input.fill('button');
  const result = page.getByRole('dialog').getByRole('link').first();
  await expect(result).toHaveText('Button Actions');
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  // The search loads the list of the pages one time, and only the part for these letters.
  expect(requests.filter((url) => url.includes('/search/')).toSorted()).toEqual([
    expect.stringMatching(/\/search\/bu\.json$/),
    expect.stringMatching(/\/search\/pages\.json$/),
  ]);
  await page.keyboard.press('Escape');
  await expect(input).toBeHidden();
  await page.keyboard.press('Control+k');
  await page.keyboard.press('ArrowDown');
  await expect(result).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/components\/actions\/button\/$/);
});

test('each example runs when it comes into view', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 450 });
  const scripts: string[] = [];
  page.on('request', (r) => scripts.push(r.url()));
  await page.goto(basePath + '/components/actions/button/', { waitUntil: 'networkidle' });
  expect(scripts.some((url) => url.endsWith('/button/busy.js'))).toBe(false);
  const save = page.getByRole('button', { name: 'Save', exact: true });
  const loaded = page.waitForResponse(/\/button\/busy\.js$/);
  await save.scrollIntoViewIfNeeded();
  await loaded;
  await expect(async () => {
    await save.click();
    await expect(save).toHaveAttribute('aria-busy', 'true', { timeout: 300 });
  }).toPass({ timeout: 5000 });
});

test('a complete dialog stays away from the camera of a phone', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium can set the safe area.');
  await page.setViewportSize({ width: 390, height: 780 });
  const tools = await page.context().newCDPSession(page);
  const insets = { top: 47, bottom: 34, left: 0, right: 0 };
  await tools.send('Emulation.setSafeAreaInsetsOverride', { insets });
  await page.goto(basePath + '/components/overlays/dialog/');
  // A phone lays its bar over the page, so it takes no room.
  await page.evaluate(() => {
    document.documentElement.style.scrollbarWidth = 'none';
  });
  await start(page);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Settings' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS('padding', '0px 0px 34px');
  await expect.poll(() => dialog.boundingBox()).toEqual({ x: 0, y: 55, width: 390, height: 725 });
  expect((await dialog.getByRole('heading', { name: 'Settings' }).boundingBox())?.y).toBeGreaterThan(47);
});

test('the Back button closes an open part before it leaves the page', async ({ page }) => {
  await page.goto(basePath + '/policy/', { waitUntil: 'networkidle' });
  await page.goto(basePath + '/components/overlays/open-and-close/');
  const url = page.url();
  await start(page);
  const back = () => page.evaluate(() => history.back());
  const drawer = page.getByRole('dialog', { name: 'Run 1482' });
  const menu = page.getByRole('menu');

  await page.getByRole('button', { name: 'Details', exact: true }).click();
  await expect(drawer).toBeVisible();
  await back();
  await expect(drawer).toBeHidden();
  expect(page.url()).toBe(url);

  // A different way to close it also removes the entry, so the next Back leaves the page.
  await page.getByRole('button', { name: 'Actions', exact: true }).click();
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect.poll(() => page.evaluate(() => history.state)).toBeNull();

  // The page loads again with an open part. Its entry must not stay.
  await page.getByRole('button', { name: 'Details', exact: true }).click();
  await expect(drawer).toBeVisible();
  await expect.poll(() => page.evaluate(() => history.state)).not.toBeNull();
  await page.reload();
  await start(page);
  await expect(drawer).toBeHidden();
  await expect.poll(() => page.evaluate(() => history.state)).toBeNull();
  await page.goBack();
  await expect(page).toHaveURL(/\/policy\/$/);
});

test('a diagram is text for a screen reader, and has the form of the look', async ({ page }) => {
  await page.goto(basePath + '/docs-as-code/');
  const picture = page.getByRole('img', { name: 'Build the documentation' });
  await expect(picture).toBeVisible();
  await expect(page.getByText('Goes to Build (read).')).toBeAttached();
  const curve = picture.locator('.nd-graph-curve').first();
  await expect(curve).toBeVisible();
  await page.getByRole('radio', { name: 'Transit' }).check();
  await expect(curve).toBeHidden();
});

// Eight parts, so that they run at the same time and each one is short.
const parts = 8;
for (const part of Array.from({ length: parts }, (_, index) => index))
  test(`each page fits at 320 px, part ${String(part + 1)}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 320, height: 680 });
    for (const path of built.filter((_, index) => index % parts === part)) {
      await page.goto(basePath + path);
      await start(page);
      expect
        .soft(await page.evaluate(() => document.documentElement.scrollWidth), path)
        .toBeLessThanOrEqual(320);
      // Some examples load a part later. Firefox warns if the page closes before the end of the download.
      await page.waitForLoadState('networkidle');
    }
  });

test('the site works without scripts', async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 320, height: 640 },
  });
  const page = await context.newPage();
  await page.goto(origin + '/nodaic/components/actions/button/');
  await expect(page.getByRole('button', { name: 'Publish' })).toBeVisible();
  await expect(page.getByRole('table', { name: 'ButtonProps', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Search' })).toBeHidden();
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('link', { name: 'Docs as code', exact: true }).click();
  // Without its styles, the page shows the picture for a phone and the one for a wide window.
  await page.waitForURL('**/docs-as-code/');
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
  await page.goto(basePath + '/components/actions/button/', { waitUntil: 'networkidle' });
  await page.locator('.docs-example summary').first().click();
  await page.getByRole('button', { name: 'Copy' }).first().click();
  await expect(page.locator('html')).toHaveAttribute('data-copied', /export default function Variants/);
});

test('search leaves an open dialog and its selection alone', async ({ page }) => {
  await page.goto(basePath + '/docs-as-code/');
  await page.keyboard.press('Control+k');
  const input = page.getByRole('searchbox');
  await input.fill('button');
  const first = page.getByRole('dialog').getByRole('link').first();
  await first.focus();
  await page.keyboard.press('Control+k');
  await expect.soft(first).toBeFocused({ timeout: 500 });
  await first.focus();
  await page.keyboard.press('/');
  await expect(first).toBeFocused({ timeout: 500 });
});

test('search does not open a second time over a non-modal dialog', async ({ page }) => {
  await page.goto(basePath + '/docs-as-code/');
  await page.locator('dialog.docs-dialog').evaluate((el) => {
    if (el instanceof HTMLDialogElement) el.show();
  });
  await page.keyboard.press('Control+k');
  await page.keyboard.press('/');
});

test('search ignores a dialog in an example', async ({ page }) => {
  await page.route('**/docs-as-code/', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      '<article ',
      '<div class="nd-bar"><input id="demo-look" type="checkbox" name="look" value="example"></div>' +
        '<dialog aria-label="Example"></dialog><article ',
    );
    await route.fulfill({ response, body });
  });
  await page.goto(basePath + '/docs-as-code/');
  await page.locator('#demo-look').dispatchEvent('change');
  await expect(page.locator('html')).toHaveAttribute('data-nd-look', 'paper');
  await page.keyboard.press('/');
  await expect(page.getByRole('searchbox')).toBeFocused({ timeout: 1000 });
});

test('search leaves composition keys to the input method', async ({ page }) => {
  await page.goto(basePath + '/docs-as-code/');
  await page.keyboard.press('/');
  const input = page.getByRole('searchbox');
  await input.fill('button');
  const first = page.getByRole('dialog').getByRole('link').first();
  await first.evaluate((link) =>
    link.addEventListener('click', (event) => {
      event.preventDefault();
      link.setAttribute('data-followed', 'yes');
    }),
  );
  await input.dispatchEvent('keydown', { key: 'Enter', isComposing: true });
  await expect(first).not.toHaveAttribute('data-followed', 'yes', { timeout: 300 });
  await input.dispatchEvent('keydown', { key: 'Escape', isComposing: true });
  await expect(input).toBeFocused({ timeout: 300 });
});

test('the key of the search works after a change of the look', async ({ page }) => {
  await page.goto(basePath + '/docs-as-code/');
  const look = page.getByRole('radio', { name: 'Transit' });
  await look.check();
  // Safari does not give the focus to a radio button after a click.
  await look.focus();
  await page.keyboard.press('/');
  await expect(page.getByRole('searchbox')).toBeFocused({ timeout: 1000 });
});

test('search ignores slash in an editor and with modifiers', async ({ page }) => {
  await page.goto(basePath + '/docs-as-code/');
  const opened = await page.evaluate(() => {
    const editor = document.createElement('div');
    editor.contentEditable = 'true';
    const span = document.createElement('span');
    editor.append(span);
    document.body.append(editor);
    const cases = [{}, { ctrlKey: true }, { metaKey: true }, { altKey: true }, { isComposing: true }];
    return cases.map((modifiers, i) => {
      const key = new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true, ...modifiers });
      (i === 0 ? span : document.body).dispatchEvent(key);
      const dialog = document.querySelector('dialog');
      const handled = key.defaultPrevented || dialog?.open;
      dialog?.close();
      return handled;
    });
  });
  expect(opened).toEqual(Array(5).fill(false));
  // On many keyboards, the slash needs the Shift key.
  await page.locator('body').dispatchEvent('keydown', { key: '/', shiftKey: true });
  await expect(page.getByRole('searchbox')).toBeFocused({ timeout: 1000 });
});

test('a Mermaid text becomes a diagram, and loads only its own kind', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'script') scripts.push(request.url());
  });
  await page.goto(basePath + '/mermaid/');
  const field = page.getByRole('textbox', { name: 'Diagram' });
  await field.scrollIntoViewIfNeeded();
  const drawing = page.getByRole('img', { name: 'The diagram of your text' });
  await expect(drawing).toContainText('Start run 1482');
  const before = scripts.length;
  await field.fill('pie\n "Good" : 3\n "Bad" : 1');
  await expect(drawing).toContainText('Good');
  // A new kind needs some code, but not the code of all kinds.
  expect(scripts.length - before).toBeGreaterThan(0);
  expect(scripts.length - before).toBeLessThan(8);
  await field.fill('pie\n "Good" : 3\n "Bad" : ');
  await expect(page.getByText('Line 3 is not correct.')).toBeVisible();
});

test('the diagram of an answer moves, opens large and obeys the strictest policy', async ({ page }) => {
  await page.goto(basePath + '/mermaid/');
  const block = page.locator('.nd-diagram-block');
  await block.scrollIntoViewIfNeeded();
  const step = block.locator('.react-flow__node', { hasText: 'Pack the order' });
  await expect(step).toBeVisible();
  const before = await step.boundingBox();
  if (!before) throw new Error('The step has no place.');
  const [x, y] = [before.x + before.width / 2, before.y + before.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 10, { steps: 5 });
  await page.mouse.up();
  await expect
    .poll(async () => Math.round(((await step.boundingBox())?.x ?? 0) - before.x))
    .toBeGreaterThan(40);
  await block.getByRole('button', { name: 'Reset layout' }).click();
  await expect.poll(async () => Math.round((await step.boundingBox())?.x ?? 0)).toBe(Math.round(before.x));
  await block.getByRole('radio', { name: 'Picture' }).check({ force: true });
  await expect(block.getByRole('img')).toContainText('Pack the order');
  await block.getByRole('button', { name: 'Large view' }).click();
  await expect(page.getByRole('dialog', { name: 'What happens to an order' })).toBeVisible();
});

test('the charts obey the strictest policy, and load only their own kinds', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 900 });
  const scripts: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'script') scripts.push(request.url());
  });
  await page.goto(basePath + '/charts/');
  const drawn = page.locator('.nd-chart-area[data-state="ready"]');

  // The page blocks a style attribute, a style element, and HTML from a text. The fixture `quiet` finds each of them.
  const bars = page.getByRole('img', { name: 'Bar chart: Runs and faults, 6 points' });
  await bars.scrollIntoViewIfNeeded();
  await expect(drawn.first()).toBeVisible();
  await bars.click({ position: { x: 240, y: 80 } });
  await expect(page.getByText(/ has \d+ runs\./)).toBeVisible();
  await bars.hover({ position: { x: 300, y: 80 } });
  // Only a drawing that is above has the numbers of the tooltip.
  await expect(bars.locator('text', { hasText: /^(?:January|February|March|April|May|June)$/ })).toHaveCount(
    7,
  );

  const kind = page.getByRole('combobox', { name: 'Kind' });
  // An example starts when it is near the view.
  await page.locator('[data-example="charts/free"]').scrollIntoViewIfNeeded();
  await kind.scrollIntoViewIfNeeded();
  const free = page.locator('[data-example]', { has: kind }).locator('.nd-chart-area');
  await expect(free).toHaveAttribute('data-state', 'ready');
  const before = scripts.length;
  await kind.selectOption('Ring');
  await expect(free).toHaveAttribute('data-state', 'ready');
  expect(scripts.length - before).toBeGreaterThan(0);
  expect(scripts.length - before).toBeLessThan(8);
  for (const name of ['Points', 'Heat map', 'Flow', 'Treemap', 'Radar', 'Gauge']) {
    await kind.selectOption(name);
    await expect(free, name).toHaveAttribute('data-state', 'ready');
  }
  await kind.selectOption('A mistake');
  await expect(free).toContainText('The chart could not be drawn: The type of series "globe" is not known.');

  const lines = page.getByRole('img', { name: 'Line chart: Requests of each region, 90 points' });
  await page.locator('[data-example="charts/zoom"]').scrollIntoViewIfNeeded();
  await lines.scrollIntoViewIfNeeded();
  await expect(lines.locator('text', { hasText: '2026-01-01' })).toBeVisible();
  await page.getByRole('button', { name: 'Zoom', exact: true }).click();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect(lines.locator('text', { hasText: '2026-01-01' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.getByRole('radio', { name: 'Transit' }).check();
  await expect(lines.locator('path[stroke-width="4"]').first()).toBeVisible();
  await expect(lines.locator('text', { hasText: '2026-01-01' })).toHaveCount(0);
});
