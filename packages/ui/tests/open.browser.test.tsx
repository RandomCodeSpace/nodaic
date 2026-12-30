import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  CommandPalette,
  ConfirmDialog,
  Dialog,
  Menu,
  MenuItem,
  MenuSubmenu,
  TextInput,
  type OpenReason,
} from '../src/index.ts';
import {
  corner,
  gone,
  mount,
  movement,
  names,
  open,
  popup,
  press,
  trigger,
  wait,
  type Change,
} from './popups.tsx';
import { because } from './setup.ts';

/** How to close each part, and the reason that the application gets. */
const ends: readonly (readonly [string, OpenReason, () => Promise<unknown>])[] = [
  ...names.map((name) => [name, 'escape', () => userEvent.keyboard('{Escape}')] as const),
  ['HoverCard', 'hover', () => userEvent.hover(document.documentElement, { position: corner })],
  ...['Popover', 'Menu', 'ContextMenu', 'Combobox', 'Dialog', 'Drawer', 'CommandPalette', 'Lightbox'].map(
    (name) =>
      [name, 'outside', () => userEvent.click(document.documentElement, { position: corner })] as const,
  ),
  ['Popover', 'press', () => userEvent.click(trigger())],
  ['Popover', 'focus', () => userEvent.keyboard('{Tab}{Tab}')],
  ['Menu', 'item', () => page.getByRole('menuitem').click()],
  ['ContextMenu', 'item', () => page.getByRole('menuitem').click()],
  ['Combobox', 'item', () => page.getByRole('option', { name: 'next' }).click()],
  ['CommandPalette', 'item', () => page.getByRole('option', { name: 'Copy' }).click()],
  ...['Dialog', 'Drawer', 'Lightbox', 'Tour'].map(
    (name) => [name, 'close-button', () => page.getByRole('button', { name: 'Close' }).click()] as const,
  ),
  // It shows only for a finger, so a mouse cannot press it here.
  [
    'CommandPalette',
    'close-button',
    () => Promise.resolve(document.querySelector<HTMLElement>('.nd-dialog-search > .nd-button')?.click()),
  ],
  ['ConfirmDialog', 'close-button', () => page.getByRole('button', { name: 'Cancel' }).click()],
  ['ConfirmDialog', 'done', () => page.getByRole('button', { name: 'Stop' }).click()],
  ['Tour', 'done', () => page.getByRole('button', { name: 'Finish' }).click()],
];

beforeEach(async () => {
  await page.viewport(1000, 700);
  // A refused closing would show at once.
  movement('0s');
});
afterEach(() => movement(''));

/**
 * When a different test page starts, Firefox can say that the mouse left this page and came back. Only a `HoverCard`
 * reacts to it, so one call of it is sufficient. All other parts must have no more calls.
 */
function calls<Call>(name: string, one: Call[], all: Call[]): Call[] {
  return name === 'HoverCard' ? one : all;
}

describe('onOpenChange', () => {
  test.each(names)('%s says why it opens', async (name) => {
    const change = vi.fn<Change>();
    await mount(name, { onOpenChange: change });
    await open(name);
    expect(calls(name, change.mock.calls.slice(0, 1), change.mock.calls)).toEqual([
      [true, because(name === 'HoverCard' ? 'hover' : 'press')],
    ]);
  });

  test.each(ends)('%s says why it closes: %s', async (name, reason, end) => {
    const change = vi.fn<Change>();
    await mount(name, { onOpenChange: change });
    await open(name);
    change.mockClear();
    await end();
    await gone(name);
    expect(calls(name, change.mock.calls.slice(-1), change.mock.calls)).toEqual([[false, because(reason)]]);
  });

  test.each(ends)('%s stays open if the application refuses: %s', async (name, reason, end) => {
    const change = vi.fn<Change>((next, details) => {
      if (!next) details.cancel();
    });
    const closed = vi.fn<() => void>();
    await mount(name, { onOpenChange: change, onClosed: closed });
    await open(name);
    await end();
    await expect.poll(() => change.mock.lastCall).toEqual([false, because(reason)]);
    await wait(60);
    expect(popup(name)).not.toBeNull();
    expect(popup(name)?.closest('[data-ending-style], [data-closed]')).toBeNull();
    expect(closed).not.toHaveBeenCalled();
  });

  test.each(names)('%s stays closed if the application refuses', async (name) => {
    const change = vi.fn<Change>((_, details) => details.cancel());
    await mount(name, { onOpenChange: change });
    await press(name);
    await expect.poll(() => change.mock.calls[0]?.[0]).toBe(true);
    await wait(100);
    expect(popup(name)).toBeNull();
  });

  test('a hover card opens and closes with the focus', async () => {
    const change = vi.fn<Change>();
    await render(<TextInput aria-label="Before" />);
    await mount('HoverCard', { onOpenChange: change });
    await userEvent.hover(document.documentElement, { position: corner });
    // After a key, the browser shows the focus, and only such a focus opens the card.
    page.getByRole('textbox').element().focus();
    await userEvent.keyboard('a');
    trigger().focus({ focusVisible: true });
    await expect.poll(() => popup('HoverCard')).not.toBeNull();
    trigger().blur();
    await gone('HoverCard');
    expect(change.mock.calls).toEqual([
      [true, because('focus')],
      [false, because('focus')],
    ]);
  });

  test('a combobox opens while the user types', async () => {
    const change = vi.fn<Change>();
    await mount('Combobox', { onOpenChange: change });
    trigger().focus();
    await userEvent.keyboard('n');
    await expect.poll(() => change.mock.calls).toEqual([[true, because('type')]]);
  });

  test('the keys of a command palette are a press', async () => {
    const change = vi.fn<Change>();
    await render(<CommandPalette label="Open" options={[]} onOpenChange={change} />);
    await userEvent.keyboard('{Control>}k{/Control}');
    await expect.poll(() => popup('CommandPalette')).not.toBeNull();
    await userEvent.keyboard('{Control>}k{/Control}');
    await gone('CommandPalette');
    expect(change.mock.calls).toEqual([
      [true, because('press')],
      [false, because('press')],
    ]);
  });

  test('a refused Escape does not close the dialog around a menu', async () => {
    await render(
      <Dialog defaultOpen title="Settings">
        <Menu
          trigger={<Button>More</Button>}
          onOpenChange={(next, details) => {
            if (!next && details.reason === 'escape') details.cancel();
          }}
        >
          <MenuItem>Copy</MenuItem>
        </Menu>
      </Dialog>,
    );
    await page.getByRole('button', { name: 'More' }).click();
    await expect.element(page.getByRole('menuitem')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await wait(60);
    await expect.element(page.getByRole('menu')).toBeVisible();
    expect(popup('Dialog')).not.toBeNull();
  });

  test('an item in a submenu closes the menu as an item', async () => {
    const change = vi.fn<Change>();
    await render(
      <Menu defaultOpen trigger={<Button>Open</Button>} onOpenChange={change}>
        <MenuSubmenu label="Share">
          <MenuItem>Copy link</MenuItem>
        </MenuSubmenu>
      </Menu>,
    );
    await page.getByRole('menuitem', { name: 'Share' }).click();
    await page.getByRole('menuitem', { name: 'Copy link' }).click();
    await gone('Menu');
    expect(change.mock.calls).toEqual([[false, because('item')]]);
  });

  test('a refused command still runs, and the palette stays', async () => {
    const run = vi.fn<() => void>();
    await render(
      <CommandPalette
        label="Open"
        defaultOpen
        options={[{ id: 'a', label: 'Copy', run }]}
        onOpenChange={(_, details) => details.cancel()}
      />,
    );
    await page.getByRole('option', { name: 'Copy' }).click();
    expect(run).toHaveBeenCalledOnce();
    await wait(60);
    expect(popup('CommandPalette')).not.toBeNull();
  });

  test('a confirm dialog that the application keeps open can run again', async () => {
    const confirm = vi.fn<() => void>();
    await render(
      <ConfirmDialog
        defaultOpen
        title="Stop?"
        confirmLabel="Stop"
        onConfirm={confirm}
        onOpenChange={(_, details) => {
          if (details.reason === 'done') details.cancel();
        }}
      />,
    );
    const action = page.getByRole('button', { name: 'Stop' });
    await action.click();
    await expect.poll(() => confirm.mock.calls.length).toBe(1);
    await expect.element(action).not.toHaveAttribute('aria-busy', 'true');
    await action.click();
    await expect.poll(() => confirm.mock.calls.length).toBe(2);
  });
});
