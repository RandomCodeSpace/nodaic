// A conversation in a `ViewerPlace`, as its docs show it.
import type { ReactElement } from 'react';
import { beforeEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { ProseImage, ViewerPlace } from '@nodaic/ui';
import { Conversation as Parts, Message } from '../src/index.ts';
import { Conversation, type Entry } from '../src/next.ts';
import { setLook } from './setup.ts';
import '../../ui/tests/rooms.css';

const src = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="100%" height="100%" fill="#1b51a5"/></svg>')}`;
const viewer = page.getByRole('dialog');
const find = (selector: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
};
const count = 400;
const text = (number: number): string => `Entry ${String(number)}`;
const entriesTo = (end: number): Entry[] =>
  Array.from({ length: end }, (_, number) => ({ kind: 'user', id: String(number), text: text(number) }));
/** The entry before the last one has a picture. */
const pictureAt = String(count - 2);
const own = (): ReactElement => (
  <ProseImage src={src} alt="Sales" width={320} height={200} fileName="sales.png" />
);
const App = ({ end = count }: { end?: number }): ReactElement => (
  <ViewerPlace className="test-box">
    <Conversation
      label="Report"
      entries={entriesTo(end).map((entry) =>
        entry.id === pictureAt ? { kind: 'own', id: entry.id, height: 200 } : entry,
      )}
      own={own}
    />
  </ViewerPlace>
);
const view = (): HTMLElement => find('.nd-conversation-view');
const inPage = (): number => (view().textContent.match(/Entry \d+/g) ?? []).length;
const fromEnd = (): number => view().scrollHeight - view().scrollTop - view().clientHeight;
const rest = async (): Promise<void> => new Promise((done) => setTimeout(done, 200));
const isOpen = async (): Promise<void> => {
  await expect.element(viewer).toBeVisible();
  await expect.poll(() => document.querySelector('[data-there]')).not.toBeNull();
  await rest();
};
const topOf = (words: string): number =>
  page.getByText(words, { exact: true }).element().getBoundingClientRect().top;

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1000, 800);
});

test('scrolls in itself, and has only the entries near its end in the page', async () => {
  await render(<App />);
  await expect.element(page.getByText(text(count - 1), { exact: true })).toBeVisible();
  await rest();
  expect(inPage()).toBeGreaterThan(0);
  expect(inPage()).toBeLessThan(150);
  expect(find('.nd-viewer-below').scrollHeight).toBe(600);
  expect(view().clientHeight).toBe(600);
  expect(fromEnd()).toBeLessThan(2);
});

test('made of parts scrolls in itself too', async () => {
  await render(
    <ViewerPlace className="test-box">
      <Parts label="Report">
        {Array.from({ length: 60 }, (_, number) => (
          <Message key={number} from="user">
            {text(number)}
          </Message>
        ))}
      </Parts>
    </ViewerPlace>,
  );
  await rest();
  expect(find('.nd-viewer-below').scrollHeight).toBe(600);
  expect(view().scrollHeight).toBeGreaterThan(600);
  expect(fromEnd()).toBeLessThan(2);
});

test('stays at its end while a picture covers it, also with new entries', async () => {
  const screen = await render(<App />);
  await page.getByRole('button', { name: 'Sales' }).click();
  await isOpen();
  await screen.rerender(<App end={count + 8} />);
  await rest();
  await userEvent.keyboard('{Escape}');
  await expect.element(viewer).not.toBeInTheDocument();
  await expect.element(page.getByText(text(count + 7), { exact: true })).toBeVisible();
  await rest();
  expect(fromEnd()).toBeLessThan(2);
});

test('keeps the place of the reader while a picture covers it, also with new entries', async () => {
  const screen = await render(<App />);
  const picture = page.getByRole('button', { name: 'Sales' });
  await expect.element(picture).toBeVisible();
  await rest();
  view().dispatchEvent(new WheelEvent('wheel', { deltaY: -80, bubbles: true }));
  view().scrollTop -= 80;
  await rest();
  const seen = text(count - 4);
  expect(fromEnd()).toBeGreaterThan(60);
  const top = topOf(seen);
  await picture.click();
  await isOpen();
  await screen.rerender(<App end={count + 8} />);
  await rest();
  await userEvent.keyboard('{Escape}');
  await expect.element(viewer).not.toBeInTheDocument();
  await rest();
  expect(Math.abs(topOf(seen) - top)).toBeLessThan(1);
  await expect.element(picture).toHaveFocus();
});
