import { expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Button, Dialog, toast, Toaster } from '../src/index.ts';
import { expectNoFaults } from './setup.ts';

const button = (name: string): ReturnType<typeof page.getByRole> => page.getByRole('button', { name });
const text = (words: string): ReturnType<typeof page.getByText> => page.getByText(words);
const closeOf = (title: string): HTMLElement => {
  const found = text(title).element().closest('.nd-toast')?.querySelector('button[aria-label="Close"]');
  if (!(found instanceof HTMLElement)) throw new Error('No button');
  return found;
};
/** The mouse of an earlier test can be on the place of a message, and hold it. */
const away = (): Promise<void> => userEvent.hover(document.documentElement, { position: { x: 5, y: 5 } });
const fakeTime = (): void => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  onTestFinished(() => void vi.useRealTimers());
};

test('F6 leads into the messages and back, also with the Tab key and after the last one', async () => {
  await render(
    <>
      <Button>In the page</Button>
      <Toaster />
    </>,
  );
  toast({ title: 'Old', timeout: 0 });
  toast({ title: 'New', timeout: 0 });
  await expect.element(text('New')).toBeVisible();
  const before = button('In the page');
  before.element().focus();
  await userEvent.keyboard('{F6}');
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Notifications');
  await userEvent.keyboard('{F6}');
  await expect.element(before).toHaveFocus();
  // Tab goes through all messages, and then back to the page.
  await userEvent.keyboard('{F6}{Tab}');
  expect(document.activeElement).toBe(closeOf('New'));
  await userEvent.keyboard('{Tab}');
  expect(document.activeElement).toBe(closeOf('Old'));
  await userEvent.keyboard('{Tab}');
  await expect.element(before).toHaveFocus();
  // After a closed message comes the next one, and the page after the last one.
  await userEvent.keyboard('{F6}{Tab}{Enter}');
  await expect.element(text('New')).not.toBeInTheDocument();
  await expect.poll(() => document.activeElement).toBe(closeOf('Old'));
  await userEvent.keyboard('{Enter}');
  await expect.element(text('Old')).not.toBeInTheDocument();
  await expect.element(before).toHaveFocus();
});

test('Escape in a message closes only this one, and no window below it', async () => {
  await render(
    <>
      <Dialog defaultOpen title="Settings">
        Text
      </Dialog>
      <Toaster />
    </>,
  );
  await expect.element(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  toast({ title: 'First', timeout: 0 });
  toast({ title: 'Second', timeout: 0 });
  await expect.element(text('Second')).toBeVisible();
  await userEvent.keyboard('{F6}{Tab}{Escape}');
  await expect.element(text('Second')).not.toBeInTheDocument();
  await expect.element(text('First')).toBeVisible();
  await expect.element(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
});

test('a click on the button of a message gives the focus back', async () => {
  await render(
    <>
      <Button>In the page</Button>
      <Toaster />
    </>,
  );
  button('In the page').element().focus();
  toast({ title: 'Sent', action: { label: 'Undo', onClick: () => undefined }, timeout: 0 });
  await button('Undo').click();
  await expect.element(text('Sent')).not.toBeInTheDocument();
  await expect.element(button('In the page')).toHaveFocus();
});

test('the time stops below the pointer, and goes on also if that message went away', async () => {
  await away();
  fakeTime();
  await render(<Toaster />);
  toast({ title: 'Long', timeout: 5000 });
  toast({ title: 'Pointed at', timeout: 0 });
  await text('Pointed at').hover();
  await vi.advanceTimersByTimeAsync(20_000);
  await expect.element(text('Long')).toBeVisible();
  closeOf('Pointed at').click();
  await expect.element(text('Pointed at')).not.toBeInTheDocument();
  await away();
  await vi.advanceTimersByTimeAsync(5100);
  await expect.element(text('Long')).not.toBeInTheDocument();
});

test('the time stops while the person is in a different window', async () => {
  await away();
  fakeTime();
  await render(<Toaster />);
  window.dispatchEvent(new Event('blur'));
  toast({ title: 'In the meantime', timeout: 5000 });
  await vi.advanceTimersByTimeAsync(20_000);
  await expect.element(text('In the meantime')).toBeVisible();
  window.dispatchEvent(new Event('focus'));
  await vi.advanceTimersByTimeAsync(5100);
  await expect.element(text('In the meantime')).not.toBeInTheDocument();
});

const touch = (on: Element, type: string, x: number, y: number): void => {
  const init = { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: x, clientY: y };
  on.dispatchEvent(new PointerEvent(type, init));
};

test.each([
  ['top', 0, -60, true],
  ['top', -60, 0, true],
  ['top', 0, 60, false],
  ['corner', 0, 60, true],
  ['corner', 60, 0, true],
  ['corner', -60, 0, false],
  ['corner', 20, 0, false],
] as const)('at the %s, a finger that moves by %s, %s takes it out: %s', async (place, x, y, isOut) => {
  await render(<Toaster place={place} />);
  toast({ title: 'A message', timeout: 0 });
  await expect.element(text('A message')).toBeVisible();
  const title = text('A message').element();
  const message = title.closest<HTMLElement>('.nd-toast');
  touch(title, 'pointerdown', 200, 200);
  touch(title, 'pointermove', 200 + x / 2, 200 + y / 2);
  touch(title, 'pointermove', 200 + x, 200 + y);
  if (isOut) expect(message?.style.translate).not.toBe('');
  touch(title, 'pointerup', 200 + x, 200 + y);
  if (isOut) await expect.element(text('A message')).not.toBeInTheDocument();
  else {
    await expect.element(text('A message')).toBeVisible();
    expect(message?.style.translate).toBe('');
  }
});

test('a fault is an alert, and no message stays after the place went away', async () => {
  const screen = await render(<Toaster />);
  toast({ title: 'Not saved', tone: 'danger', timeout: 0 });
  await expect.element(page.getByRole('alert')).toHaveTextContent('Not saved');
  await expectNoFaults();
  await screen.unmount();
  await render(<Toaster />);
  toast({ title: 'Saved', timeout: 0 });
  await expect.element(text('Saved')).toBeVisible();
  await expect.element(text('Not saved')).not.toBeInTheDocument();
});
