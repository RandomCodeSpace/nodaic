import type { ReactElement } from 'react';
import { beforeEach, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { ColorChoice } from '../src/index.ts';
import { finger, small } from './finger.ts';
import { expectNoFaults, setLook } from './setup.ts';

const hues = [
  { value: 'blue', label: 'Blue', series: 1 },
  { value: 'green', label: 'Green', series: 3 },
  { value: 'sand', label: 'Sand', color: '#e8dcc0' },
  { value: 'red', label: 'Red', series: 8, disabled: true },
] as const;

function Hues({ change }: { change?: (value: string) => void }): ReactElement {
  return (
    <form>
      <ColorChoice label="Color" name="color" defaultValue="blue" options={hues} onValueChange={change} />
      <button type="reset">Reset</button>
    </form>
  );
}

const radio = (name: string) => page.getByRole('radio', { name });
const value = (): unknown => new FormData(document.querySelector('form') ?? undefined).get('color');
/** The marks with a ring around them. */
const ringed = (): (string | null)[] =>
  [...document.querySelectorAll('.nd-mark')]
    .filter((mark) => getComputedStyle(mark).outlineColor === getComputedStyle(document.body).color)
    .map((mark) => mark.textContent);

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(600, 400);
});

test('a press on a mark and the keys choose a color, and a form has it', async () => {
  const change = vi.fn<(value: string) => void>();
  await render(<Hues change={change} />);
  await expect.element(page.getByRole('radiogroup', { name: 'Color' })).toBeVisible();
  expect(ringed()).toEqual(['Blue']);
  await page.getByTitle('Sand').click();
  expect(value()).toBe('sand');
  await expect.poll(ringed).toEqual(['Sand']);
  await expect.element(radio('Sand')).toBeChecked();
  radio('Sand').element().focus();
  await userEvent.keyboard('{ArrowLeft}');
  await expect.element(radio('Green')).toBeChecked();
  await expect.element(radio('Green')).toHaveFocus();
  await expect.element(radio('Red')).toBeDisabled();
  expect(change.mock.calls).toEqual([['sand'], ['green']]);
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect.poll(value).toBe('blue');
  await expect.poll(ringed).toEqual(['Blue']);
});

test.each([
  ['paper', 'light'],
  ['paper', 'dark'],
  ['transit', 'light'],
  ['transit', 'dark'],
])('has no fault, and each color is there: %s %s', async (look, scheme) => {
  setLook(look, scheme);
  await render(<Hues />);
  // The plain button of this page has the colors of the browser.
  await expectNoFaults(document.querySelector('.nd-field') ?? undefined);
  const colors = [...document.querySelectorAll('.nd-color-mark')].map(
    (mark) => mark.querySelector('rect')?.getAttribute('fill') ?? getComputedStyle(mark).backgroundColor,
  );
  expect(new Set(colors).size).toBe(4);
  expect(colors[2]).toBe('#e8dcc0');
  expect(colors).not.toContain('rgba(0, 0, 0, 0)');
});

test.runIf(navigator.userAgent.includes('Chrome'))('a finger has 44 px', async () => {
  await finger(true);
  onTestFinished(() => finger(false));
  await render(<ColorChoice label="Color" options={hues} />);
  expect(small()).toEqual([]);
  for (const option of document.querySelectorAll('.nd-mark-option')) {
    const { width, height } = option.getBoundingClientRect();
    expect([width, height]).toEqual([44, 44]);
  }
});
