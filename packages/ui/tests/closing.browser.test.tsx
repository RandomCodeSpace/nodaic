import { useRef, useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  Combobox,
  CommandPalette,
  ConfirmDialog,
  ContextMenu,
  Dialog,
  DialogClose,
  Drawer,
  HoverCard,
  Menu,
  MenuItem,
  Popover,
  TextInput,
  type FocusTarget,
} from '../src/index.ts';
import {
  gone,
  mount,
  movement,
  names,
  open,
  options,
  parts,
  popup,
  settle,
  trigger,
  wait,
} from './popups.tsx';

beforeEach(async () => {
  await page.viewport(1000, 700);
});
afterEach(() => movement(''));

describe.each([
  ['with an animation', '120ms'],
  ['without an animation', '0s'],
])('onClosed, %s', (_, time) => {
  test.each(names)('%s says one time that it is closed', async (name) => {
    movement(time);
    const during: string[] = [];
    const closed = vi.fn<() => void>(() => {
      const running = popup(name)
        ?.getAnimations()
        .some(({ playState }) => playState === 'running');
      during.push(running ? 'moves' : 'ends');
    });
    await mount(name, {
      onClosed: closed,
      // Firefox can say that the mouse left the page when a different test page starts.
      onOpenChange: (next, { reason, cancel }) => {
        if (!next && reason === 'hover') cancel();
      },
    });
    for (const count of [1, 2]) {
      await open(name);
      expect(closed).toHaveBeenCalledTimes(count - 1);
      await userEvent.keyboard('{Escape}');
      await gone(name);
      await wait(50);
      expect(closed).toHaveBeenCalledTimes(count);
      trigger().blur();
    }
    expect(during).toEqual(['ends', 'ends']);
  });
});

/** It removes the dialog when it is closed, and moves the focus. */
function Removed(): ReactElement {
  const [there, setThere] = useState(true);
  const next = useRef<HTMLInputElement>(null);
  return (
    <>
      {there ? (
        <Dialog
          defaultOpen
          title="Rename"
          onClosed={() => {
            setThere(false);
            next.current?.focus();
          }}
        />
      ) : null}
      <TextInput ref={next} aria-label="Next" />
    </>
  );
}

describe('onClosed', () => {
  test('waits for the end of the animation', async () => {
    movement('400ms');
    const closed = vi.fn<() => void>();
    await mount('Dialog', { onClosed: closed });
    await open('Dialog');
    await userEvent.keyboard('{Escape}');
    await wait(100);
    expect(popup('Dialog')).not.toBeNull();
    expect(closed).not.toHaveBeenCalled();
    await gone('Dialog');
    expect(closed).toHaveBeenCalledOnce();
  });

  test('does not run if the part opens again before the end', async () => {
    movement('400ms');
    const closed = vi.fn<() => void>();
    const dialog = (shown: boolean): ReactElement => (
      <Dialog open={shown} onOpenChange={() => {}} onClosed={closed} title="Rename" />
    );
    const screen = await render(dialog(true));
    await screen.rerender(dialog(false));
    await wait(100);
    await screen.rerender(dialog(true));
    await wait(600);
    expect(closed).not.toHaveBeenCalled();
    expect(popup('Dialog')).not.toBeNull();
    await screen.rerender(dialog(false));
    await expect.poll(() => closed.mock.calls.length).toBe(1);
  });

  test('the application can remove the part and move the focus', async () => {
    await render(<Removed />);
    await settle('Dialog');
    await userEvent.keyboard('{Escape}');
    await gone('Dialog');
    await expect.element(page.getByRole('textbox', { name: 'Next' })).toHaveFocus();
    await wait(100);
    await expect.element(page.getByRole('textbox', { name: 'Next' })).toHaveFocus();
  });
});

/** The application has the state, and closes the part with a button of its own. */
function Kept({ name }: { name: 'Combobox' | 'ContextMenu' | 'HoverCard' }): ReactElement {
  const [shown, setShown] = useState(false);
  const own = { open: shown, onOpenChange: setShown };
  return (
    <>
      <div className="place">
        {name === 'Combobox' ? <Combobox {...own} aria-label="Open" options={options} /> : null}
        {name === 'ContextMenu' ? (
          <ContextMenu {...own} trigger={<button type="button">Open</button>}>
            <MenuItem>Copy</MenuItem>
          </ContextMenu>
        ) : null}
        {name === 'HoverCard' ? (
          <HoverCard {...own} href="#a" preview="Files">
            Open
          </HoverCard>
        ) : null}
      </div>
      <output>{shown ? 'open' : 'closed'}</output>
      <button type="button" id="close" onClick={() => setShown(false)}>
        Close
      </button>
    </>
  );
}

describe('open', () => {
  test.each(['Combobox', 'ContextMenu', 'HoverCard'] as const)(
    'the application can close a %s from outside',
    async (name) => {
      await render(<Kept name={name} />);
      for (let time = 0; time < 2; time++) {
        await open(name);
        expect(document.querySelector('output')?.textContent).toBe('open');
        document.querySelector<HTMLElement>('#close')?.click();
        await gone(name);
        trigger().blur();
      }
    },
  );

  test('a context menu does not open without a press, because it has no place', async () => {
    await render(
      <ContextMenu open onOpenChange={() => {}} trigger={<Button>Open</Button>}>
        <MenuItem>Copy</MenuItem>
      </ContextMenu>,
    );
    await wait(100);
    expect(popup('ContextMenu')).toBeNull();
    await page.getByRole('button', { name: 'Open' }).click({ button: 'right' });
    await expect.element(page.getByRole('menu')).toBeVisible();
  });
});

/** Two fields: one in the part, and one in the page. */
function Focus({
  part,
  initial,
  final,
  wrong,
}: {
  part: 'Popover' | 'Dialog' | 'Drawer' | 'ConfirmDialog' | 'Menu' | 'ContextMenu' | 'CommandPalette';
  initial?: boolean;
  final?: boolean;
  /** What the parts get in the place of a ref. */
  wrong?: unknown;
}): ReactElement {
  const inside = useRef<HTMLInputElement>(null);
  const outside = useRef<HTMLInputElement>(null);
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- an application in JavaScript can give this
  const other = wrong as FocusTarget | undefined;
  const initialFocus = initial === undefined ? other : initial ? inside : false;
  const finalFocus = final === undefined ? other : final ? outside : false;
  const button = <Button>Open</Button>;
  const own = { trigger: button, initialFocus, finalFocus };
  const content = (
    <>
      <TextInput aria-label="First" />
      <TextInput aria-label="Second" ref={inside} />
    </>
  );
  return (
    <>
      <TextInput aria-label="After" ref={outside} />
      <TextInput aria-label="Other" />
      <div className="place">
        {part === 'Popover' ? (
          <Popover {...own} title="Filter">
            {content}
          </Popover>
        ) : null}
        {part === 'Dialog' ? (
          <Dialog {...own} title="Rename" actions={<DialogClose>Cancel</DialogClose>}>
            {content}
          </Dialog>
        ) : null}
        {part === 'Drawer' ? (
          <Drawer {...own} title="Details">
            {content}
          </Drawer>
        ) : null}
        {part === 'ConfirmDialog' ? (
          <ConfirmDialog
            {...own}
            title="Stop?"
            description={content}
            confirmLabel="Stop"
            onConfirm={() => {}}
          />
        ) : null}
        {part === 'Menu' ? (
          <Menu trigger={button} finalFocus={finalFocus}>
            <MenuItem>Copy</MenuItem>
          </Menu>
        ) : null}
        {part === 'ContextMenu' ? (
          <ContextMenu trigger={button} finalFocus={finalFocus}>
            <MenuItem>Copy</MenuItem>
          </ContextMenu>
        ) : null}
        {part === 'CommandPalette' ? (
          <CommandPalette label="Open" options={[]} finalFocus={finalFocus} />
        ) : null}
      </div>
    </>
  );
}

/** The closing makes a new control, and it gets the focus. */
function New({ part, find }: { part: string; find: () => HTMLElement | null }): ReactElement {
  const [ended, setEnded] = useState(false);
  return (
    <>
      <div className="place">
        {parts[part]?.({
          finalFocus: find,
          onOpenChange: (next) => {
            if (!next) setEnded(true);
          },
        })}
      </div>
      <p id="after">Text</p>
      {ended ? (
        <button type="button" id="new">
          Undo
        </button>
      ) : null}
    </>
  );
}

const field = (name: string) => page.getByRole('textbox', { name, includeHidden: true });
const windows = ['Popover', 'Dialog', 'Drawer', 'ConfirmDialog'] as const;

describe('the focus', () => {
  test.each(windows)('%s starts at the ref, and ends at the other ref', async (part) => {
    await render(<Focus part={part} initial final />);
    await open(part);
    await expect.element(field('Second')).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await gone(part);
    await expect.element(field('After')).toHaveFocus();
  });

  test.each(['Menu', 'ContextMenu', 'CommandPalette'] as const)('%s ends at the ref', async (part) => {
    await render(<Focus part={part} final />);
    await open(part);
    await userEvent.keyboard('{Escape}');
    await gone(part);
    await expect.element(field('After')).toHaveFocus();
  });

  test.each([...windows, 'Menu', 'ContextMenu', 'CommandPalette', 'Tour'] as const)(
    '%s ends at what a function finds, also if it is new in the page',
    async (part) => {
      const give: { element: HTMLElement | null } = { element: null };
      const screen = await render(<New part={part} find={() => give.element} />);
      trigger().focus();
      await open(part);
      await userEvent.keyboard('{Escape}');
      await gone(part);
      // Without an element, the focus goes to its normal place.
      await expect.poll(() => document.activeElement).toBe(trigger());
      await screen.unmount();
      await render(<New part={part} find={() => document.querySelector<HTMLElement>('#new')} />);
      await open(part);
      expect(document.querySelector('#new')).toBeNull();
      await userEvent.keyboard('{Escape}');
      await gone(part);
      await expect.poll(() => document.activeElement?.id).toBe('new');
    },
  );

  test.each(windows)('%s moves nothing with `false`', async (part) => {
    await render(<Focus part={part} initial={false} final={false} />);
    trigger().focus();
    await userEvent.keyboard('{Enter}');
    await expect.poll(() => popup(part)).not.toBeNull();
    await wait(200);
    expect(document.activeElement).toBe(trigger());
    field('Second').element().focus();
    await userEvent.keyboard('{Escape}');
    await gone(part);
    expect(document.activeElement).not.toBe(trigger());
  });

  test.each([...windows, 'Menu', 'ContextMenu'] as const)(
    '%s has the normal focus with a value that does not exist',
    async (part) => {
      const screen = await render(<Focus part={part} wrong="first" />);
      for (const wrong of ['first', null, true, 3]) {
        await screen.rerender(<Focus part={part} wrong={wrong} />);
        trigger().focus();
        await open(part);
        if (part === 'ConfirmDialog')
          await expect.element(page.getByRole('button', { name: 'Cancel' })).toHaveFocus();
        else if (part !== 'Menu' && part !== 'ContextMenu')
          await expect.element(field('First')).toHaveFocus();
        await userEvent.keyboard('{Escape}');
        await gone(part);
        await expect.poll(() => document.activeElement).toBe(trigger());
      }
    },
  );

  test.each(['Popover', 'Menu'] as const)('the Tab key goes on behind a %s', async (part) => {
    await render(
      <>
        <Focus part={part} final />
        <TextInput aria-label="Behind" />
      </>,
    );
    await open(part);
    if (part === 'Popover') field('Second').element().focus();
    await userEvent.keyboard('{Tab}');
    await gone(part);
    await wait(50);
    await expect.element(field('Behind')).toHaveFocus();
  });

  test('a press on a different field keeps the focus there', async () => {
    await render(<Focus part="Popover" final />);
    await open('Popover');
    await field('Other').click();
    await gone('Popover');
    await wait(50);
    await expect.element(field('Other')).toHaveFocus();
    // The next closing without such a press uses the ref again.
    await open('Popover');
    await userEvent.click(trigger());
    await gone('Popover');
    await expect.element(field('After')).toHaveFocus();
  });
});
