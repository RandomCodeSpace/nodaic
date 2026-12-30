import { useState, type ReactElement } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Button, TextInput, Veil } from '../src/index.ts';
import { movement, wait } from './popups.tsx';
import { expectNoFaults, setLook } from './setup.ts';

const part = (): HTMLElement => {
  const element = document.querySelector<HTMLElement>('.nd-veil');
  if (!element) throw new Error('No veil');
  return element;
};
const field = page.getByRole('textbox', { name: 'Name', includeHidden: true });
const cover = (): Element | null => document.querySelector('.nd-veil-cover');
const size = (): number[] => {
  const { width, height } = part().getBoundingClientRect();
  return [width, height, document.documentElement.scrollHeight];
};

/** The application gives a new key to the field if `fresh` is true, so that React makes a new element. */
function List({ loading, turn = 0, id }: { loading: boolean; turn?: number; id?: string }): ReactElement {
  return (
    <>
      <Veil loading={loading} label="Loading the runs">
        <p>Run 1482</p>
        <TextInput key={turn} id={id} aria-label="Name" defaultValue="old" />
      </Veil>
      <Button>Outside</Button>
    </>
  );
}

function Self(): ReactElement {
  const [loading, setLoading] = useState(false);
  return (
    <Veil loading={loading}>
      <Button
        onClick={() => {
          setLoading(true);
          setTimeout(setLoading, 500, false);
        }}
      >
        Load again
      </Button>
    </Veil>
  );
}

const markBox = (): DOMRect =>
  document.querySelector('.nd-veil-mark')?.getBoundingClientRect() ?? new DOMRect();

beforeEach(async () => {
  setLook('paper', 'light');
  movement('0s');
  await page.viewport(600, 500);
});
afterEach(() => movement(''));

test('the content stays and nobody can use it, and the mark comes late without a jump', async () => {
  const screen = await render(<List loading={false} />);
  const before = size();
  await screen.rerender(<List loading />);
  // The content is closed at once.
  expect(part().querySelector('.nd-veil-content')?.hasAttribute('inert')).toBe(true);
  expect(part().querySelector('.nd-veil-content')?.getAttribute('aria-busy')).toBe('true');
  expect(cover()).toBeNull();
  await wait(150);
  expect(cover()).toBeNull();
  await expect.poll(cover).not.toBeNull();
  expect(size()).toEqual(before);
  await expect.element(page.getByText('Run 1482')).toBeVisible();
  expect(Number(getComputedStyle(part().querySelector('.nd-veil-content') ?? part()).opacity)).toBeLessThan(
    0.6,
  );
  await expect.element(page.getByRole('status')).toHaveTextContent('Loading the runs');
  await expectNoFaults();
  const mark = document.querySelector('.nd-veil-mark')?.getBoundingClientRect();
  const box = part().getBoundingClientRect();
  expect(Math.abs((mark?.top ?? 0) + 20 - box.top - box.height / 2)).toBeLessThanOrEqual(1);
  // The Tab key goes to what is outside.
  await userEvent.tab();
  await expect.element(page.getByRole('button', { name: 'Outside' })).toHaveFocus();
  await screen.rerender(<List loading={false} />);
  expect(cover()).toBeNull();
  expect(size()).toEqual(before);
  expect(part().querySelector('[inert], [aria-busy]')).toBeNull();
  // The person was not in the content, so the focus stays.
  await expect.element(page.getByRole('button', { name: 'Outside' })).toHaveFocus();
});

test('a short wait shows nothing', async () => {
  const screen = await render(<List loading />);
  const seen = vi.fn<() => void>();
  const observer = new MutationObserver(() => cover() && seen());
  observer.observe(document.body, { childList: true, subtree: true });
  await wait(100);
  await screen.rerender(<List loading={false} />);
  await wait(400);
  observer.disconnect();
  expect(seen).not.toHaveBeenCalled();
});

test('the focus comes back to where it was, with the place in the text', async () => {
  const screen = await render(<List loading={false} />);
  await field.click();
  const input = field.element();
  if (!(input instanceof HTMLInputElement)) throw new Error('No input');
  input.setSelectionRange(1, 2);
  await screen.rerender(<List loading />);
  // It is not lost in the meantime.
  expect(document.activeElement).toBe(part());
  await wait(400);
  await screen.rerender(<List loading={false} />);
  await expect.element(field).toHaveFocus();
  expect([input.selectionStart, input.selectionEnd]).toEqual([1, 2]);
});

test('a new element with the same id gets the focus, and without one it is not lost', async () => {
  const screen = await render(<List loading={false} id="name" />);
  await field.click();
  await screen.rerender(<List loading id="name" />);
  await screen.rerender(<List loading={false} id="name" turn={1} />);
  await expect.element(field).toHaveFocus();
  await screen.rerender(<List loading turn={1} id="name" />);
  await screen.rerender(<List loading={false} turn={2} />);
  expect(document.activeElement).toBe(part());
  await userEvent.tab();
  await expect.element(field).toHaveFocus();
  // Now it is a normal part again, and a press on its text gives it no focus.
  expect(part().hasAttribute('tabindex')).toBe(false);
});

test('a person who goes to a different place in the meantime stays there', async () => {
  const screen = await render(<List loading={false} />);
  await field.click();
  await screen.rerender(<List loading />);
  await page.getByRole('button', { name: 'Outside' }).click();
  await screen.rerender(<List loading={false} />);
  await expect.element(page.getByRole('button', { name: 'Outside' })).toHaveFocus();
});

test('a button in the content that starts the loading keeps the focus', async () => {
  await render(<Self />);
  const button = page.getByRole('button', { name: 'Load again' });
  button.element().focus();
  await userEvent.keyboard('{Enter}');
  await expect.poll(cover).not.toBeNull();
  await expect.poll(cover).toBeNull();
  await expect.element(button).toHaveFocus();
});

test('in a high part, the mark is in view', async () => {
  await render(
    <Veil loading>
      <div ref={(element) => element?.style.setProperty('height', '4000px')}>Many rows</div>
    </Veil>,
  );
  await expect.poll(cover).not.toBeNull();
  expect(markBox().bottom).toBeLessThanOrEqual(500);
  expect(markBox().top).toBeGreaterThan(0);
  window.scrollTo(0, 3400);
  await expect.poll(() => markBox().top).toBeGreaterThanOrEqual(0);
  expect(markBox().bottom).toBeLessThanOrEqual(500);
  window.scrollTo(0, 0);
});
