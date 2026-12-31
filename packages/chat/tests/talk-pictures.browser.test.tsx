import './talk.css';
import './setup.ts';
import { ViewerPlace } from '@nodaic/ui';
import type { ReactElement, ReactNode } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Conversation, type Entry, type EntryFile } from '../src/next.ts';
import { expectNoFaults, setLook } from './setup.ts';

const drawing = (width: number): string =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${String(width)}" height="40"><rect width="100%" height="100%" fill="#1b51a5"/></svg>`)}`;
const file = (name: string, width: number, more: Partial<EntryFile> = {}): EntryFile => ({
  id: name,
  name: `${name}.png`,
  picture: drawing(width),
  ...more,
});
const talk = (...files: EntryFile[]): Entry[] => [{ kind: 'user', id: 'asks', text: 'Look', files }];

const Box = ({ children }: { children: ReactNode }): ReactElement => (
  <div className="talk-box">{children}</div>
);
const InPlace = ({ children }: { children: ReactNode }): ReactElement => (
  <ViewerPlace>
    <Box>{children}</Box>
  </ViewerPlace>
);

const button = (name: string) => page.getByRole('button', { name: `${name}.png` });
const title = (name: string) => page.getByRole('heading', { name });
const viewer = page.getByRole('dialog');

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(900, 700);
});

test('the pictures of a message are one series, and the head has the name and the detail of each file', async () => {
  const onAction = vi.fn<(...values: unknown[]) => void>();
  const files = [
    file('one', 61, { detail: '1 KB' }),
    { id: 'text', name: 'text.md', detail: '2 KB' },
    file('own', 62, { opens: true }),
    file('two', 63, { detail: '3 KB', fileName: 'second.png', facts: 'from today', download: '/two.png' }),
    file('three', 64),
  ];
  await render(<Conversation entries={talk(...files)} onAction={onAction} />, { wrapper: InPlace });
  await button('one').click();
  await expect.element(title('one.png')).toBeVisible();
  await expect.element(page.getByText('61 × 40, 1 KB')).toBeVisible();
  expect(page.getByRole('link', { name: 'Download' }).elements()).toHaveLength(0);
  // The one that the application shows is not in the series.
  await page.getByRole('button', { name: 'Next' }).click();
  await expect.element(title('second.png')).toBeVisible();
  await expect.element(page.getByText('63 × 40, from today')).toBeVisible();
  await expect.element(page.getByRole('link', { name: 'Download' })).toHaveAttribute('href', '/two.png');
  await expectNoFaults();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect.element(title('three.png')).toBeVisible();
  await userEvent.keyboard('{Escape}');
  await expect.element(viewer).not.toBeInTheDocument();
  // The focus goes to the picture that the person looked at last.
  await expect.element(button('three')).toHaveFocus();
  expect(onAction).not.toHaveBeenCalled();
  await button('own').click();
  expect(onAction).toHaveBeenCalledOnce();
  expect(viewer.elements()).toHaveLength(0);
});

test('without a place for it, the series is a window with the name of the picture', async () => {
  await render(<Conversation entries={talk(file('one', 61), file('two', 62))} />, { wrapper: Box });
  await button('two').click();
  await expect.element(page.getByRole('dialog', { name: 'two.png' })).toBeVisible();
  await userEvent.keyboard('{ArrowLeft}');
  await expect.element(page.getByRole('dialog', { name: 'one.png' })).toBeVisible();
  await expectNoFaults();
  await userEvent.keyboard('{Escape}');
  await expect.element(button('one')).toHaveFocus();
});

test('one picture opens alone, and has no next one', async () => {
  await render(<Conversation entries={talk(file('one', 61, { detail: '1 KB' }))} />, { wrapper: InPlace });
  await button('one').click();
  await expect.element(page.getByText('61 × 40, 1 KB')).toBeVisible();
  expect(page.getByRole('button', { name: 'Next' }).elements()).toHaveLength(0);
  await userEvent.keyboard('{Escape}');
  await expect.element(button('one')).toHaveFocus();
});
