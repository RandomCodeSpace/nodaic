// After the list of a `Select` closes, a person goes on from this field. In a window, the focus went to the window itself, so
// the next Tab started at its top, and a person who fills a form with the keyboard lost the place after each list.
import type { ReactElement, ReactNode } from 'react';
import { beforeEach, describe, expect, test } from 'vitest';
import { page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  Dialog,
  Drawer,
  Menu,
  MenuContent,
  MenuItem,
  Popover,
  Select,
  TextInput,
} from '../src/index.ts';
import { movement, wait } from './popups.tsx';
import { setLook } from './setup.ts';

const options = ['One', 'Two', 'Three'].map((label) => ({ value: label, label }));
const list = (): HTMLSelectElement => {
  const element = document.querySelector('select');
  if (!element) throw new Error('No list');
  return element;
};
const isOpen = (): boolean => list().matches(':open');

interface Around {
  children: ReactNode;
}
const windows: Record<string, readonly [part: (props: Around) => ReactElement, width: number]> = {
  Dialog: [
    ({ children }) => (
      <Dialog defaultOpen title="Edit">
        {children}
      </Dialog>
    ),
    1000,
  ],
  'Dialog as a sheet': [
    ({ children }) => (
      <Dialog defaultOpen title="Edit">
        {children}
      </Dialog>
    ),
    390,
  ],
  Drawer: [
    ({ children }) => (
      <Drawer defaultOpen title="Edit">
        {children}
      </Drawer>
    ),
    1000,
  ],
  Popover: [
    ({ children }) => (
      <Popover defaultOpen title="Edit" trigger={<Button>Open</Button>}>
        {children}
      </Popover>
    ),
    1000,
  ],
  Menu: [
    ({ children }) => (
      <Menu defaultOpen trigger={<Button>Open</Button>}>
        <MenuContent label="Size">{children}</MenuContent>
        <MenuItem>Copy</MenuItem>
      </Menu>
    ),
    1000,
  ],
};

/** What closes the list, and what has the focus after it. */
const ways: Record<string, readonly [close: () => Promise<void>, next: 'list' | 'After']> = {
  Escape: [() => userEvent.keyboard('{Escape}'), 'list'],
  'Enter on an option': [() => userEvent.keyboard('{ArrowDown}{Enter}'), 'list'],
  'a press on an option': [
    () => userEvent.click(document.querySelectorAll('option')[2] ?? document.body),
    'list',
  ],
  'a second press on the field': [() => userEvent.click(list()), 'list'],
  // As in a page without a window: Chromium only closes the list, and the next Tab goes on. Safari does both at once.
  Tab: [() => userEvent.keyboard('{Tab}'), server.browser === 'chromium' ? 'list' : 'After'],
};

beforeEach(() => {
  setLook('paper', 'light');
  movement('0s');
});

// The other browsers show the list of the system, and the focus never leaves the field.
describe.runIf(CSS.supports('appearance', 'base-select') && CSS.supports('selector(:open)'))(
  'the focus after the list of a Select closes',
  () => {
    describe.each(Object.entries(windows))('in a %s', (_, [Window, width]) => {
      test.each(Object.entries(ways))('by %s', async (_way, [close, next]) => {
        await page.viewport(width, 700);
        await render(
          <Window>
            <TextInput aria-label="Before" />
            <Select aria-label="Size" options={options} />
            <TextInput aria-label="After" />
          </Window>,
        );
        await expect.element(page.getByRole('textbox', { name: 'Before' })).toBeVisible();
        // The window gives the first focus itself, a moment after it opens.
        await wait(80);
        list().focus();
        await userEvent.keyboard(' ');
        await expect.poll(isOpen).toBe(true);
        await close();
        await expect.poll(isOpen).toBe(false);
        // The window looks for a lost focus a moment later.
        await wait(80);
        const wanted = next === 'list' ? list() : page.getByRole('textbox', { name: next }).element();
        expect(document.activeElement).toBe(wanted);
        if (next !== 'list') return;
        await userEvent.keyboard('{Tab}');
        await expect.element(page.getByRole('textbox', { name: 'After' })).toHaveFocus();
      });
    });

    test('a move of the focus in the list is no blur for the application', async () => {
      const blurs: string[] = [];
      await render(
        <Dialog defaultOpen title="Edit">
          <Select aria-label="Size" options={options} onBlur={() => blurs.push('blur')} />
          <TextInput aria-label="After" />
        </Dialog>,
      );
      await wait(80);
      list().focus();
      await userEvent.keyboard(' ');
      await expect.poll(isOpen).toBe(true);
      await userEvent.keyboard('{ArrowDown}{Enter}');
      await expect.poll(isOpen).toBe(false);
      await wait(80);
      const before = blurs.length;
      await userEvent.keyboard('{Tab}');
      await expect.element(page.getByRole('textbox', { name: 'After' })).toHaveFocus();
      expect(blurs).toHaveLength(before + 1);
    });
  },
);
