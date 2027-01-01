// One Escape closes only the newest part. A window that closes with a list in it takes away what a person wrote.
import { useState, type ReactElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, test } from 'vitest';
import { page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { DatePicker } from '../../dates/src/index.ts';
import '../../dates/src/styles.css';
import {
  BackProvider,
  Button,
  Combobox,
  ConfirmDialog,
  ContextMenu,
  Dialog,
  Drawer,
  Menu,
  MenuContent,
  MenuItem,
  Popover,
  Reader,
  SearchDialog,
  Select,
  TextInput,
  Tooltip,
  Workspace,
} from '../src/index.ts';
import './escape.css';
import { wait } from './popups.tsx';
import { setLook } from './setup.ts';

const nothing = (): void => undefined;
const options = ['One', 'Two', 'Three'].map((label) => ({ value: label, label }));

interface Around {
  children: ReactNode;
}
function Panel({ children }: Around): ReactElement {
  const [open, setOpen] = useState(true);
  return (
    <Workspace panel={{ id: 'a', label: 'Details', open, onOpenChange: setOpen, content: children }}>
      Page
    </Workspace>
  );
}
function Read({ children }: Around): ReactElement {
  const [open, setOpen] = useState(true);
  return (
    <Reader open={open} onOpenChange={setOpen} anchor={{ x: 40, y: 40, width: 60, height: 20 }} title="File">
      {children}
    </Reader>
  );
}

/** Each kind of window, how wide the page is, and what is in the page while it is open. */
const windows: Record<string, [(props: Around) => ReactElement, number, string]> = {
  Dialog: [
    ({ children }) => (
      <Dialog defaultOpen title="Edit">
        {children}
      </Dialog>
    ),
    1000,
    '.nd-dialog',
  ],
  'Dialog as a sheet': [
    ({ children }) => (
      <Dialog defaultOpen title="Edit">
        {children}
      </Dialog>
    ),
    390,
    '.nd-dialog',
  ],
  Drawer: [
    ({ children }) => (
      <Drawer defaultOpen title="Edit">
        {children}
      </Drawer>
    ),
    1000,
    '.nd-drawer',
  ],
  Popover: [
    ({ children }) => (
      <Popover defaultOpen title="Edit" trigger={<Button>Open</Button>}>
        {children}
      </Popover>
    ),
    1000,
    '.nd-popover',
  ],
  'Panel of a Workspace': [Panel, 1400, '.nd-workspace-place[data-open]'],
  'Panel as a sheet': [Panel, 390, '.nd-workspace-place[data-open]'],
  Reader: [Read, 1000, '.nd-reader'],
  ConfirmDialog: [
    ({ children }) => (
      <ConfirmDialog
        defaultOpen
        trigger={<Button>Ask</Button>}
        title="Stop?"
        confirmLabel="Stop"
        onConfirm={nothing}
      >
        {children}
      </ConfirmDialog>
    ),
    1000,
    '.nd-confirm',
  ],
  SearchDialog: [
    ({ children }) => (
      <SearchDialog
        defaultOpen
        label="Search"
        trigger={<Button>Search</Button>}
        query=""
        onQueryChange={nothing}
        onTake={nothing}
        options={options}
        tools={children}
      />
    ),
    1000,
    '.nd-search-window',
  ],
};

/** Escape closes the window. With text that is not saved, the windows for a form ask first, and "Discard" closes them. */
async function leave(selector: string): Promise<void> {
  await userEvent.keyboard('{Escape}');
  if (/dialog|drawer|popover|reader/.test(selector)) {
    await expect.element(page.getByRole('group', { name: 'Your text is not saved.' })).toBeVisible();
    expect(has(selector)()).toBe(true);
    await page.getByRole('button', { name: 'Discard' }).click();
  }
  await expect.poll(has(selector)).toBe(false);
}

const field = (): HTMLElement => {
  const element = document.querySelector<HTMLElement>('[data-inner], [aria-label="Inner"], .nd-date-button');
  if (!element) throw new Error('No field');
  return element;
};
const isOpen = (): boolean => document.querySelector('[aria-label="Inner"]')?.matches(':open') === true;
const has = (selector: string) => (): boolean => document.querySelector(selector) !== null;

interface Inner {
  part: ReactElement;
  /** Real keys that open it. */
  keys: string;
  /** Is it open? */
  shown: () => boolean;
}
/**
 * Firefox on Linux opens a list or a picker of the system only in the window that is in front, and the pages of the tests run
 * side by side. So there these tests would show the luck of the page. They run in Firefox on other systems.
 */
const opensLists = !(server.browser === 'firefox' && server.platform === 'linux');

/** What can be open in a window. The first ones belong to the browser. */
const inner: Record<string, Inner> = {
  Select: { part: <Select aria-label="Inner" options={options} />, keys: ' ', shown: isOpen },
  'Select with the list of the system': {
    part: <Select aria-label="Inner" className="test-system-list" options={options} />,
    keys: ' ',
    shown: isOpen,
  },
  Combobox: {
    part: <Combobox aria-label="Inner" options={options} />,
    keys: '{ArrowDown}',
    shown: has('.nd-combobox-popup'),
  },
  Menu: {
    part: (
      <Menu trigger={<Button data-inner="">More</Button>}>
        <MenuItem>Copy</MenuItem>
      </Menu>
    ),
    keys: '{Enter}',
    shown: has('[role=menu]'),
  },
  ContextMenu: {
    part: (
      <ContextMenu trigger={<Button data-inner="">Area</Button>}>
        <MenuItem>Copy</MenuItem>
      </ContextMenu>
    ),
    keys: '{Shift>}{F10}{/Shift}',
    shown: has('[role=menu]'),
  },
  'Select in a Menu': {
    part: (
      <Menu trigger={<Button data-inner="">Size</Button>}>
        <MenuContent label="Size">
          <Select aria-label="Inner" options={options} />
        </MenuContent>
      </Menu>
    ),
    keys: ' ',
    shown: isOpen,
  },
  DatePicker: {
    // The button beside the field
    part: <DatePicker aria-label="Day" />,
    keys: '{Enter}',
    shown: has('.nd-date-popup'),
  },
  'Tooltip that explains': {
    part: (
      <Tooltip openOnPress text="It is deleted each night">
        <Button data-inner="">About</Button>
      </Tooltip>
    ),
    keys: '{Enter}',
    shown: has('.nd-tooltip'),
  },
};

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1000, 700);
});

/** A list or a picker of the browser is outside of the page in Firefox, and the keys of a test do not reach it there. */
const isFar = server.browser === 'firefox';

describe.each(Object.entries(windows))('in a %s', (_, [Window, width, selector]) => {
  const isInside = (): boolean => document.querySelector(selector)?.contains(document.activeElement) === true;

  test.each(Object.entries(inner).filter(([name]) => opensLists || !name.includes('Select')))(
    'Escape closes only the newest: %s',
    async (name, { part, keys, shown }) => {
      const inMenu = name === 'Select in a Menu';
      await page.viewport(width, 700);
      await render(
        <Window>
          <TextInput aria-label="Written" />
          {part}
        </Window>,
      );
      // The window gives the first focus itself, a moment after it opens. A panel that is there from the start takes none.
      if (!selector.includes('workspace')) await expect.poll(isInside).toBe(true);
      await wait(50);
      await page.getByRole('textbox', { name: 'Written' }).fill('A long text');
      field().focus();
      if (inMenu) {
        await userEvent.keyboard('{Enter}');
        await expect.poll(has('[role=menu]')).toBe(true);
        document.querySelector<HTMLElement>('[role=menu] select')?.focus();
      }
      // Only Chromium makes a menu from this key, and not on a Mac.
      if (name === 'ContextMenu' && (server.browser !== 'chromium' || server.platform === 'darwin'))
        await userEvent.click(field(), { button: 'right' });
      else await userEvent.keyboard(keys);
      // The calendar loads at its first opening.
      await expect.poll(shown, { timeout: 4000 }).toBe(true);
      await userEvent.keyboard('{Escape}');
      if (isFar && name.includes('Select'))
        document.querySelector<HTMLElement>('[aria-label="Inner"]')?.blur();
      await expect.poll(shown).toBe(false);
      await wait(60);
      // The work of the person is still there, and the focus is back in the window.
      expect(has(selector)()).toBe(true);
      expect(document.querySelector<HTMLInputElement>('[aria-label="Written"]')?.value).toBe('A long text');
      if (inMenu) {
        expect(has('[role=menu]')()).toBe(true);
        document.querySelector<HTMLElement>('[role=menu] select')?.focus();
        await userEvent.keyboard('{Escape}');
        await expect.poll(has('[role=menu]')).toBe(false);
        expect(has(selector)()).toBe(true);
      } else if (isFar && name.includes('Select')) field().focus();
      expect(isInside()).toBe(true);
      // The next one is for the window.
      await leave(selector);
    },
  );
});

// WebKit shows no picker in a test.
const all: Record<string, string[]> = { chromium: ['date', 'time', 'color'], firefox: ['date'] };
const pickers = opensLists ? (all[server.browser] ?? []) : [];

describe.runIf(pickers.length > 0)('a field of the browser with a picker', () => {
  test.each(pickers.length > 0 ? pickers : ['none'])('%s: Escape closes only the picker', async (type) => {
    await render(
      <Dialog defaultOpen title="Edit">
        <TextInput aria-label="Written" />
        <input aria-label="Inner" type={type} />
      </Dialog>,
    );
    await page.getByRole('textbox', { name: 'Written' }).fill('A long text');
    field().focus();
    await userEvent.keyboard(' ');
    await expect.poll(isOpen).toBe(true);
    // The picker is a page of its own, and on a slow computer it loses a key that comes while it loads.
    for (let press = 0; press < 5 && isOpen(); press += 1) {
      await userEvent.keyboard('{Escape}');
      await wait(200);
    }
    expect(isOpen()).toBe(false);
    expect(has('.nd-dialog')()).toBe(true);
    await leave('.nd-dialog');
  });
});

test.runIf(opensLists)(
  'the Back button closes only an open list, and the next one closes the window',
  async () => {
    await render(
      <BackProvider always>
        <Dialog defaultOpen title="Edit">
          <TextInput aria-label="Written" />
          <Select aria-label="Inner" options={options} />
        </Dialog>
      </BackProvider>,
    );
    await page.getByRole('textbox', { name: 'Written' }).fill('A long text');
    field().focus();
    await userEvent.keyboard(' ');
    await expect.poll(isOpen).toBe(true);
    history.back();
    await expect.poll(isOpen).toBe(false);
    await wait(200);
    expect(document.querySelector<HTMLInputElement>('[aria-label="Written"]')?.value).toBe('A long text');
    history.back();
    await page.getByRole('button', { name: 'Discard' }).click();
    await expect.poll(has('.nd-dialog')).toBe(false);
  },
);
