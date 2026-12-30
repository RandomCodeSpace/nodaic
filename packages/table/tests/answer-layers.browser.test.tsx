import { Prose } from '@nodaic/ui';
import type { ReactElement } from 'react';
import { beforeEach, expect, test } from 'vitest';
import { cdp, page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { AnswerTable } from '../src/answer/index.ts';
import '../src/answer/answer.css';
import { setLook } from './setup.ts';

// An answer can have many tables, and each head has a button that nobody sees. A group for each one costs time in each
// picture of a scroll.

const table = (columns: string[]): ReactElement => (
  <Prose>
    <AnswerTable caption="Files" columns={columns} rows={[columns]} />
  </Prose>
);
const icon = (at: number): string =>
  getComputedStyle(document.querySelectorAll('.nd-answer-mark svg')[at] ?? document.body).visibility;

/** How many groups the browser makes for the page: a part with `opacity`, `z-index` and so on. */
async function groups(): Promise<number> {
  const { documents } = await cdp().send('DOMSnapshot.captureSnapshot', {
    computedStyles: [],
    includePaintOrder: true,
  });
  return documents.reduce((sum, { layout }) => sum + layout.stackingContexts.index.length, 0);
}

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(900, 500);
  await userEvent.hover(document.documentElement, { position: { x: 890, y: 490 } });
});

test.runIf(server.browser === 'chromium')('a hidden button in a head makes no group', async () => {
  const screen = await render(table(['a']));
  const one = await groups();
  await screen.rerender(table(['a', 'b', 'c', 'd']));
  expect(document.querySelectorAll('.nd-answer-mark')).toHaveLength(4);
  expect(await groups()).toBe(one);
});

test('a head shows its button at the pointer and at the focus', async () => {
  await render(table(['a', 'b']));
  const button = page.getByRole('button').nth(1);
  expect([icon(0), icon(1)]).toEqual(['hidden', 'hidden']);
  expect(getComputedStyle(button.element(), '::after').content).toBe('none');
  await userEvent.hover(document.querySelectorAll('th')[1] ?? document.body);
  await expect.poll(() => icon(1)).toBe('visible');
  // Then the area for the press is there too.
  expect(getComputedStyle(button.element(), '::after').content).toBe('""');
  await userEvent.hover(document.documentElement, { position: { x: 890, y: 490 } });
  await expect.poll(() => icon(1)).toBe('hidden');
  await userEvent.tab();
  expect(document.activeElement?.className).toContain('nd-answer-mark');
  expect(icon(0)).toBe('visible');
});
