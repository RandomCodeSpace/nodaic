// Opens the built pages in the oldest browsers that Nodaic supports. It runs in a container of
// Playwright from that time, so it uses only what the old version has.
import { mkdirSync } from 'node:fs';
import playwright from 'playwright';

const faults = [];
const pictures = '/work/test-results/old-browsers';
mkdirSync(pictures, { recursive: true });

function check(name, value, expected) {
  if (value !== expected) faults.push(`${name}: ${String(value)} instead of ${String(expected)}`);
}

async function open(browser, name, address, size, scheme = 'light') {
  const context = await browser.newContext({ viewport: size, colorScheme: scheme });
  const page = await context.newPage();
  page.on('pageerror', (error) => faults.push(`${name}: ${error.message}`));
  const listen = (message) => {
    // The browser does not know these two yet, and Nodaic works without them.
    const known = /'popover' attribute|require-trusted-types-for/.test(message.text());
    if (message.type() === 'error' && !known) faults.push(`${name}: ${message.text()}`);
  };
  page.on('console', listen);
  await page.goto(address, { waitUntil: 'networkidle' });
  // This version of Playwright adds a style element for a picture, and the content policy blocks it.
  page.off('console', listen);
  await page.screenshot({ path: `${pictures}/${name}.png` });
  return page;
}

const css = (page, selector, property) =>
  page.evaluate(
    ([element, name]) => getComputedStyle(document.querySelector(element)).getPropertyValue(name),
    [selector, property],
  );

const wide = { width: 1280, height: 800 };
const narrow = { width: 390, height: 800 };
const example = 'http://localhost:4180/';
const site = 'http://localhost:4181/nodaic/';

for (const engine of process.argv.slice(2)) {
  const browser = await playwright[engine].launch();
  const name = `${engine}-${browser.version()}`;
  console.log(name);

  const paper = await open(browser, `${name}-paper`, `${example}?look=paper`, wide);
  check(`${name} paper`, await css(paper, 'body', 'background-color'), 'rgb(243, 241, 236)');
  check(`${name} rail`, await css(paper, '.nd-shell-rail', 'display'), 'flex');
  check(`${name} button`, await css(paper, '[data-variant=primary]', 'background-color'), 'rgb(27, 81, 165)');
  await paper.getByText('Skipped').click();
  check(`${name} checkbox`, await paper.getByRole('checkbox', { name: 'Skipped' }).isChecked(), true);

  // The graph moves here too, and its picture has the same form.
  await paper.locator('.nd-graph-live[data-ready]').waitFor();
  const node = paper.locator('.react-flow__node').first();
  check(
    `${name} graph`,
    await css(paper, '.nd-graph-live .nd-graph-edge > .nd-graph-curve', 'display'),
    'inline',
  );
  const place = await node.boundingBox();
  await paper.locator('.nd-graph-percent + button').click();
  await paper.waitForTimeout(500);
  const next = await node.boundingBox();
  check(`${name} graph zoom`, next.width > place.width * 1.2, true);
  const still = await browser.newContext({ viewport: wide, javaScriptEnabled: false });
  const picture = await still.newPage();
  await picture.goto(example);
  await picture.screenshot({ path: `${pictures}/${name}-no-script.png` });
  check(
    `${name} graph picture`,
    await picture.getByRole('img', { name: 'Steps of the pipeline' }).isVisible(),
    true,
  );

  const dark = await open(browser, `${name}-dark`, `${example}?look=paper`, wide, 'dark');
  check(`${name} system scheme`, await css(dark, 'body', 'background-color'), 'rgb(28, 26, 23)');

  const transit = await open(
    browser,
    `${name}-transit`,
    `${example}?look=transit&scheme=light`,
    wide,
    'dark',
  );
  check(`${name} transit`, await css(transit, 'body', 'background-color'), 'rgb(255, 255, 255)');
  check(`${name} bar`, await css(transit, '.nd-bar', 'background-color'), 'rgb(11, 13, 14)');
  check(`${name} metro line`, await css(transit, '.nd-graph-edge .nd-graph-metro', 'display'), 'inline');
  check(`${name} text in the bar`, await css(transit, '.nd-bar', 'color'), 'rgb(255, 255, 255)');

  // The navigation is a drawer, or it is above the text if the browser has no popover.
  const phone = await open(browser, `${name}-phone`, `${example}?look=paper`, narrow);
  const button = phone.getByRole('button', { name: 'Open navigation' });
  if (await button.isVisible()) await button.click();
  check(`${name} navigation`, await phone.getByRole('link', { name: /Nightly build/ }).isVisible(), true);
  check(
    `${name} width`,
    await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
  );

  const page = await open(browser, `${name}-site`, `${site}components/actions/button/`, wide);
  const busy = page.getByRole('button', { name: /^Sav/ });
  await busy.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1000);
  await busy.click();
  check(`${name} live example`, await busy.getAttribute('aria-busy'), 'true');
  await browser.close();
}

if (faults.length > 0) {
  console.error(faults.join('\n'));
  process.exit(1);
}
console.log('All pages work.');
