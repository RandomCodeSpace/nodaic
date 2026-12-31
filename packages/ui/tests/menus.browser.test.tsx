import { StrictMode, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { cdp, page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  CloseIcon,
  ConfirmDialog,
  ContextMenu,
  CopyIcon,
  Dialog,
  Dot,
  IconButton,
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuGroup,
  MenuItem,
  MenuRadioGroup,
  MenuSeparator,
  MenuSubmenu,
  MoreIcon,
  Popover,
  Row,
  RowList,
  Segmented,
  SharedMenu,
  Slider,
  TextInput,
  Tooltip,
  useMenu,
  type MenuItemProps,
  type MenuProps,
  type OpenDetails,
} from '../src/index.ts';
import { movement, wait } from './popups.tsx';
import { because, expectNoFaults, setLook } from './setup.ts';

type Change = (open: boolean, details: OpenDetails) => void;

/** An item whose name starts with this text. The name has the detail and the hint too. */
const item = (name: string) => page.getByRole('menuitem', { name: new RegExp(`^${name}`) });
const button = (name = 'Actions') => page.getByRole('button', { name, exact: true });
const lists = (): Element[] => [...document.querySelectorAll('[role=menu]')];
const box = (element: Element): DOMRect => element.getBoundingClientRect();

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1000, 700);
  // A color in the middle of a movement is no design.
  movement('0s');
});
afterEach(async () => {
  document.documentElement.removeAttribute('dir');
  movement('');
  await page.viewport(1000, 700);
  // The mouse must not be over the menu of the next test.
  await userEvent.hover(document.documentElement, { position: { x: 990, y: 690 } });
});

/** The content policy of the project blocks style attributes in the code. */
function at(place: string): (element: HTMLElement | null) => void {
  return (element) => {
    if (element) element.style.cssText = `position: fixed; ${place}`;
  };
}

function Simple({ children, ...rest }: Partial<MenuProps>): ReactElement {
  return (
    <Menu trigger={<Button>Actions</Button>} {...(rest as object)}>
      {children ?? (
        <>
          <MenuItem>Copy</MenuItem>
          <MenuItem>Move</MenuItem>
        </>
      )}
    </Menu>
  );
}

/** Opens the menu with a key, so that an item has the focus. */
async function openByKey(name = 'Actions'): Promise<void> {
  button(name).element().focus();
  await userEvent.keyboard('{Enter}');
  await expect.poll(() => lists().length).toBe(1);
}

const shown = (): string[] =>
  [...document.querySelectorAll('.nd-menu-reason')]
    .filter((line) => line.checkVisibility())
    .map((line) => line.textContent);

const color = (name: string): string => getComputedStyle(item(name).element()).color;

function Delete(): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Simple>
        <MenuItem onClick={() => setOpen(true)}>Delete</MenuItem>
      </Simple>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Delete it?"
        confirmLabel="Delete"
        onConfirm={() => {}}
      />
    </>
  );
}

const choice = (name: string) => page.getByRole('menuitemradio', { name: new RegExp(`^${name}`) });

const many = (count: number): ReactElement[] =>
  Array.from({ length: count }, (_, index) => <MenuItem key={index}>Item {index}</MenuItem>);

const mouse = (type: string, target: Element, left: number, top: number): void => {
  const init = { bubbles: true, cancelable: true, clientX: left, clientY: top, button: 0 };
  target.dispatchEvent(
    type.startsWith('pointer')
      ? new PointerEvent(type, { ...init, pointerType: 'mouse' })
      : new MouseEvent(type, init),
  );
};

function Again(): ReactElement {
  const menu = useMenu();
  const [turn, setTurn] = useState(0);
  return (
    <>
      <Button key={turn} {...menu.button('x')}>
        Actions
      </Button>
      <SharedMenu menu={menu}>
        {() => <MenuCheckboxItem onCheckedChange={() => setTurn(turn + 1)}>Turn</MenuCheckboxItem>}
      </SharedMenu>
    </>
  );
}

function Counts(): ReactElement {
  const count = useRef(0);
  return (
    <Menu trigger={<Button>Actions</Button>}>
      {() => {
        count.current += 1;
        return <MenuItem>Opened {count.current}</MenuItem>;
      }}
    </Menu>
  );
}

function Back(): ReactElement {
  const [menu, setMenu] = useState(false);
  const [submenu, setSubmenu] = useState(false);
  useEffect(() => {
    const back = (): void => (submenu ? setSubmenu(false) : setMenu(false));
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  });
  return (
    <Simple open={menu} onOpenChange={setMenu}>
      <MenuSubmenu label="Share" open={submenu} onOpenChange={setSubmenu}>
        <MenuItem>By mail</MenuItem>
      </MenuSubmenu>
    </Simple>
  );
}

const move = (target: Element, x: number, y: number): void => {
  const init = { bubbles: true, clientX: x, clientY: y, pointerType: 'mouse' };
  target.dispatchEvent(new PointerEvent('pointermove', init));
};

function touch(element: Element, type: string, x: number, y: number): boolean {
  const init = { bubbles: true, cancelable: true, clientX: x, clientY: y };
  return element.dispatchEvent(
    type.startsWith('pointer')
      ? new PointerEvent(type, { ...init, pointerType: 'touch', pointerId: 7, isPrimary: true })
      : new MouseEvent(type, { ...init, detail: 1 }),
  );
}

const under = (left: number, top: number): string | undefined =>
  document.elementFromPoint(left, top)?.closest('[role=menuitem]')?.textContent;

/** What the browser sends when a finger goes up. */
function lift(element: Element, x: number, y: number): void {
  for (const type of ['pointerup', 'mousedown', 'mouseup', 'click']) touch(element, type, x, y);
}

describe('an item', () => {
  test('has an icon, a second line of at most 256 pixels, a hint and a mark', async () => {
    await render(
      <Simple>
        <MenuItem icon={<CopyIcon />} detail={'Copies all files '.repeat(8)} hint="Ctrl C">
          Copy
        </MenuItem>
        <MenuItem hint={12} end={<Dot label="New" tone="info" />}>
          Move
        </MenuItem>
      </Simple>,
    );
    await button().click();
    const detail = document.querySelector('.nd-menu-detail');
    if (!detail) throw new Error('no detail');
    expect(box(detail).width).toBeLessThanOrEqual(256);
    expect(box(detail).width).toBeGreaterThan(150);
    expect(document.querySelector('.nd-menu-icon svg')).not.toBeNull();
    expect(item('Copy').element().textContent).toMatch(/Copies all files.*Ctrl C/);
    expect(item('Move').element().textContent).toContain('Move12');
    await expectNoFaults();
  });

  test('that is off says why, and neighbors with the same reason say it one time', async () => {
    const run = vi.fn<() => void>();
    const content = (extra: ReactNode): ReactElement => (
      <Simple>
        <MenuItem disabled reason="You are offline." onClick={run}>
          Copy
        </MenuItem>
        {extra}
        <MenuItem disabled reason="You are offline.">
          Move
        </MenuItem>
        <MenuItem disabled reason="The file is locked.">
          Rename
        </MenuItem>
        <MenuItem disabled={false} reason="Not now">
          Open
        </MenuItem>
      </Simple>
    );
    const screen = await render(content(null));
    await openByKey();
    expect(shown()).toEqual(['You are offline.', 'The file is locked.']);
    // Each item has its description, also if a different one shows it.
    await expect.element(item('Copy')).toHaveAccessibleDescription('You are offline.');
    await expect.element(item('Move')).toHaveAccessibleDescription('You are offline.');
    await expect.element(item('Open')).not.toHaveAttribute('aria-describedby');
    // The keys reach an item that is off, and nothing happens.
    await expect.element(item('Copy')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(run).not.toHaveBeenCalled();
    expect(lists()).toHaveLength(1);
    await expectNoFaults();
    // They are no neighbors now.
    await screen.rerender(content(<MenuItem>New</MenuItem>));
    expect(shown()).toEqual(['You are offline.', 'You are offline.', 'The file is locked.']);
    await screen.rerender(content(null));
    expect(shown()).toEqual(['You are offline.', 'The file is locked.']);
  });

  test('has a tone, and a tone that does not exist is the normal one', async () => {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- an application in JavaScript can give this
    const wrong = { tone: 'green' } as unknown as Pick<MenuItemProps, 'tone'>;
    await render(
      <Simple>
        <MenuItem>Normal</MenuItem>
        <MenuItem tone="danger">Danger</MenuItem>
        <MenuItem tone="attention">Attention</MenuItem>
        <MenuItem {...wrong}>Wrong</MenuItem>
      </Simple>,
    );
    await button().click();
    expect(new Set(['Normal', 'Danger', 'Attention'].map(color)).size).toBe(3);
    expect(color('Wrong')).toBe(color('Normal'));
  });

  test('runs its action after the closing, with the focus at the button', async () => {
    const steps: string[] = [];
    const step = (name: string) => (): void => {
      steps.push(`${name}: ${String(lists().length)} ${document.activeElement?.textContent ?? ''}`);
    };
    await render(
      <Simple onClosed={step('closed')}>
        <MenuItem onClick={step('run')}>Copy</MenuItem>
      </Simple>,
    );
    await button().click();
    await item('Copy').click();
    expect(steps).toEqual(['closed: 0 Actions', 'run: 0 Actions']);
  });

  test('can give the focus to a field without a step at the button', async () => {
    const focused = vi.fn<() => void>();
    function Rename(): ReactElement {
      const [open, setOpen] = useState(false);
      return (
        <>
          <Menu trigger={<Button onFocus={focused}>Actions</Button>}>
            <MenuItem movesFocus onClick={() => setOpen(true)}>
              Rename
            </MenuItem>
            <MenuItem movesFocus>Nothing</MenuItem>
          </Menu>
          {open ? <TextInput aria-label="Name" ref={(field) => field?.focus()} /> : null}
        </>
      );
    }
    await render(<Rename />);
    await button().click();
    await item('Rename').click();
    await expect.element(page.getByRole('textbox')).toHaveFocus();
    await wait(100);
    await expect.element(page.getByRole('textbox')).toHaveFocus();
    expect(focused).not.toHaveBeenCalled();
    // An action that forgets it does not lose the focus.
    await button().click();
    await item('Nothing').click();
    await expect.element(button()).toHaveFocus();
  });

  test('opens a dialog that gives the focus back to the button', async () => {
    await render(<Delete />);
    await openByKey();
    await userEvent.keyboard('{Enter}');
    const dialog = page.getByRole('alertdialog');
    await expect.element(dialog).toBeVisible();
    await expect.poll(() => dialog.element().contains(document.activeElement)).toBe(true);
    await userEvent.keyboard('{Escape}');
    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(button()).toHaveFocus();
  });

  test('that is a switch keeps the menu open', async () => {
    const change = vi.fn<(on: boolean) => void>();
    await render(
      <Simple>
        <MenuCheckboxItem mark="switch" onCheckedChange={change}>
          Sounds
        </MenuCheckboxItem>
      </Simple>,
    );
    await openByKey();
    const sounds = page.getByRole('menuitemcheckbox', { name: 'Sounds' });
    const mark = document.querySelector('.nd-menu-switch');
    if (!mark) throw new Error('no switch');
    expect(box(sounds.element()).right - box(mark).right).toBeLessThan(12);
    await userEvent.keyboard(' ');
    await expect.element(sounds).toBeChecked();
    await sounds.click();
    await expect.element(sounds).not.toBeChecked();
    expect(change.mock.calls).toEqual([[true], [false]]);
    expect(lists()).toHaveLength(1);
    await expectNoFaults();
  });
});

describe('a menu of choices', () => {
  const sizes = [
    { value: 's', label: 'Small', detail: 'For a list' },
    { value: 'm', label: 'Medium', detail: 'For a text' },
    { value: 'l', label: 'Large', disabled: true, reason: 'The window is too small.' },
  ] as const;
  function Sizes({ change }: { change: (size: string) => void }): ReactElement {
    const [size, setSize] = useState<'s' | 'm' | 'l'>('m');
    return (
      <Simple>
        <MenuRadioGroup
          label="Size"
          options={sizes}
          value={size}
          closeOnChoice
          onValueChange={(next) => {
            setSize(next);
            change(next);
          }}
        />
        <MenuItem>Reset</MenuItem>
      </Simple>
    );
  }

  test('starts at the present choice, and Enter keeps it', async () => {
    const change = vi.fn<(size: string) => void>();
    await render(<Sizes change={change} />);
    await openByKey();
    await expect.element(choice('Medium')).toHaveFocus();
    expect(choice('Medium').element().textContent).toContain('For a text');
    await expect.element(choice('Large')).toHaveAccessibleDescription('The window is too small.');
    await expectNoFaults();
    await userEvent.keyboard('{Enter}');
    expect(lists()).toHaveLength(0);
    expect(change).not.toHaveBeenCalled();
    await expect.element(button()).toHaveFocus();
    // Also after a press with the mouse
    await button().click();
    await expect.element(choice('Medium')).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}{Enter}');
    expect(change).toHaveBeenCalledExactlyOnceWith('s');
    await openByKey();
    await expect.element(choice('Small')).toBeChecked();
    await expect.element(choice('Small')).toHaveFocus();
  });
});

function Share({ onOpenChange, onRun }: { onOpenChange?: Change; onRun?: () => void }): ReactElement {
  return (
    <Simple onOpenChange={onOpenChange}>
      <MenuItem>Copy</MenuItem>
      <MenuSubmenu label="Share">
        <MenuItem onClick={onRun}>By mail</MenuItem>
        <MenuItem>By link</MenuItem>
      </MenuSubmenu>
      <MenuItem>Move</MenuItem>
      <MenuItem>Rename</MenuItem>
      <MenuItem>Delete</MenuItem>
    </Simple>
  );
}

describe('a submenu', () => {
  test('opens with the mouse over its row, and stays while the mouse goes to it', async () => {
    const run = vi.fn<() => void>();
    await render(<Share onRun={run} />);
    await button().click();
    await userEvent.hover(item('Share'));
    await expect.element(item('By mail')).toBeVisible();
    const row = box(item('Share').element());
    const list = box(lists()[1] ?? document.body);
    expect(list.left).toBeGreaterThanOrEqual(row.right);
    // The way from the row to the last item crosses the row below. The events come in one step, because the submenu
    // closes if the mouse stays there.
    const below = item('Move').element();
    const last = item('By link').element();
    move(item('Share').element(), row.right - 30, row.bottom - 4);
    move(below, row.right - 6, row.bottom + 4);
    move(last, list.left + 20, box(last).top + 10);
    await wait(300);
    expect(lists()).toHaveLength(2);
    await expect.element(item('By link')).toHaveFocus();
    await item('By mail').click();
    expect(run).toHaveBeenCalledOnce();
    expect(lists()).toHaveLength(0);
  });

  test('closes if the mouse goes to a different item', async () => {
    await render(<Share />);
    await button().click();
    await userEvent.hover(item('Share'));
    await expect.element(item('By mail')).toBeVisible();
    await userEvent.hover(item('Copy'));
    await expect.poll(() => lists().length).toBe(1);
    await expect.element(item('Copy')).toHaveFocus();
    // It waits a moment in the triangle, and then closes.
    await userEvent.hover(item('Share'));
    await expect.element(item('By mail')).toBeVisible();
    const below = item('Move').element();
    await userEvent.hover(below, { position: { x: box(below).width - 4, y: 4 } });
    await expect.poll(() => lists().length).toBe(1);
    await expect.element(item('Move')).toHaveFocus();
  });

  test.each([
    ['ltr', '{ArrowRight}', '{ArrowLeft}'],
    ['rtl', '{ArrowLeft}', '{ArrowRight}'],
  ])('works with the keys, %s', async (direction, forward, backward) => {
    document.documentElement.dir = direction;
    const change = vi.fn<Change>();
    await render(<Share onOpenChange={change} />);
    await openByKey();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(item('Share')).toHaveAttribute('aria-expanded', 'false');
    await userEvent.keyboard(forward);
    await expect.element(item('By mail')).toHaveFocus();
    await expect.element(item('Share')).toHaveAttribute('aria-expanded', 'true');
    const [first, second] = lists().map(box);
    if (!first || !second) throw new Error('no submenu');
    if (direction === 'ltr') expect(second.left).toBeGreaterThan(first.left + first.width / 2);
    else expect(second.right).toBeLessThan(first.right - first.width / 2);
    await expectNoFaults();
    await userEvent.keyboard(backward);
    expect(lists()).toHaveLength(1);
    await expect.element(item('Share')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect.element(item('By mail')).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(lists()).toHaveLength(1);
    await expect.element(item('Share')).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(lists()).toHaveLength(0);
    await expect.element(button()).toHaveFocus();
    expect(change.mock.calls).toEqual([
      [true, because('press')],
      [false, because('escape')],
    ]);
  });

  test.each(['ltr', 'rtl'])('is under its row, or over it, on a phone, %s', async (direction) => {
    document.documentElement.dir = direction;
    await page.viewport(320, 640);
    await render(
      <Simple defaultOpen>
        <MenuSubmenu label="Share">
          <MenuItem>By mail to all people of the team</MenuItem>
        </MenuSubmenu>
      </Simple>,
    );
    await item('Share').click();
    await expect.element(item('By mail')).toBeVisible();
    const row = box(item('Share').element());
    const list = box(lists()[1] ?? document.body);
    expect(list.top).toBeGreaterThanOrEqual(row.bottom);
    expect(list.top).toBeLessThan(row.bottom + 10);
    expect(list.left).toBeGreaterThanOrEqual(8);
    expect(list.right).toBeLessThanOrEqual(312);
  });

  test('goes over its row if there is no room under it', async () => {
    await page.viewport(320, 640);
    await render(
      <div ref={at('inset: auto auto 8px 8px')}>
        <Simple defaultOpen>
          <MenuItem>Copy</MenuItem>
          <MenuSubmenu label="Share">
            {Array.from({ length: 6 }, (_, index) => (
              <MenuItem key={index}>By way {index} to all people</MenuItem>
            ))}
          </MenuSubmenu>
        </Simple>
      </div>,
    );
    await item('Share').click();
    await expect.poll(() => lists().length).toBe(2);
    expect(box(lists()[1] ?? document.body).bottom).toBeLessThanOrEqual(box(item('Share').element()).top);
  });

  test('a finger opens it and closes it', async () => {
    await render(<Share />);
    await button().click();
    const share = item('Share').element();
    const { x, y } = box(share);
    for (const count of [2, 1]) {
      touch(share, 'pointerdown', x + 5, y + 5);
      lift(share, x + 5, y + 5);
      expect(lists()).toHaveLength(count);
    }
  });

  test('the application can close it before the menu, for example with the Back button', async () => {
    await render(<Back />);
    await openByKey();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(item('By mail')).toHaveFocus();
    window.dispatchEvent(new PopStateEvent('popstate'));
    await expect.poll(() => lists().length).toBe(1);
    await expect.element(item('Share')).toHaveFocus();
    window.dispatchEvent(new PopStateEvent('popstate'));
    await expect.poll(() => lists().length).toBe(0);
    await expect.element(button()).toHaveFocus();
    // An action in the submenu closes both.
    await openByKey();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(item('By mail')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(lists()).toHaveLength(0);
    await openByKey();
    await wait(50);
    expect(lists()).toHaveLength(1);
  });

  test('that is off does not open', async () => {
    await render(
      <Simple>
        <MenuSubmenu label="Share" disabled reason="You are offline.">
          <MenuItem>By mail</MenuItem>
        </MenuSubmenu>
      </Simple>,
    );
    await openByKey();
    await userEvent.keyboard('{ArrowRight}{Enter}');
    await userEvent.hover(item('Share'));
    await wait(200);
    expect(lists()).toHaveLength(1);
    await expect.element(item('Share')).toHaveAccessibleDescription('You are offline.');
  });
});

describe('content between the items', () => {
  test('the arrow keys go through it, and each control keeps its own keys', async () => {
    const zoom = vi.fn<(value: number) => void>();
    const size = vi.fn<(value: string) => void>();
    await render(
      <Simple>
        <MenuItem>Copy</MenuItem>
        <MenuContent label="Text">
          <Segmented
            aria-label="Text"
            defaultValue="m"
            onValueChange={size}
            options={[
              { value: 's', label: 'S' },
              { value: 'm', label: 'M' },
              { value: 'l', label: 'L' },
            ]}
          />
        </MenuContent>
        <MenuSeparator />
        <MenuContent label="Zoom">
          <Slider
            aria-label="Zoom"
            defaultValue={100}
            min={50}
            max={150}
            step={50}
            onValueChange={zoom}
            marks={[{ value: 50 }, { value: 100 }, { value: 150 }]}
          />
        </MenuContent>
        <MenuItem>Move</MenuItem>
      </Simple>,
    );
    await openByKey();
    await expectNoFaults();
    await expect.element(item('Copy')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(page.getByRole('radio', { name: 'M' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(size).toHaveBeenCalledExactlyOnceWith('l');
    await userEvent.keyboard('{ArrowDown}');
    const slider = page.getByRole('slider');
    await expect.element(slider).toHaveFocus();
    await expect.element(slider).toHaveValue('100');
    await userEvent.keyboard('{ArrowRight}');
    expect(zoom).toHaveBeenCalledExactlyOnceWith(150);
    await userEvent.keyboard('{Home}');
    expect(zoom).toHaveBeenLastCalledWith(50);
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(item('Move')).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    await expect.element(page.getByRole('radio', { name: 'L' })).toHaveFocus();
    await userEvent.keyboard('{Home}');
    await userEvent.keyboard('{Escape}');
    expect(lists()).toHaveLength(0);
    expect(zoom).toHaveBeenCalledTimes(2);
  });

  test('the mouse can use it, and the menu stays open', async () => {
    await render(
      <Simple>
        <MenuContent label="Text">
          <Segmented
            aria-label="Text"
            defaultValue="s"
            options={[
              { value: 's', label: 'Small' },
              { value: 'l', label: 'Large' },
            ]}
          />
        </MenuContent>
      </Simple>,
    );
    await button().click();
    await page.getByRole('radio', { name: 'Large' }).click();
    await expect.element(page.getByRole('radio', { name: 'Large' })).toBeChecked();
    expect(lists()).toHaveLength(1);
  });
});

describe('the place', () => {
  test('is below or above, at the start or at the end, in both directions', async () => {
    for (const direction of ['ltr', 'rtl'] as const)
      for (const side of ['top', 'bottom'] as const)
        for (const align of ['start', 'end'] as const) {
          document.documentElement.dir = direction;
          const screen = await render(
            <div ref={at('inset: 300px auto auto 400px')}>
              <Simple side={side} align={align} defaultOpen />
            </div>,
          );
          await expect.poll(() => lists().length).toBe(1);
          const from = box(button().element());
          const list = box(lists()[0] ?? document.body);
          if (side === 'top') expect(list.bottom).toBe(from.top - 4);
          else expect(list.top).toBe(from.bottom + 4);
          const left = (align === 'start') === (direction === 'ltr');
          if (left) expect(Math.abs(list.left - from.left)).toBeLessThanOrEqual(1);
          else expect(Math.abs(list.right - from.right)).toBeLessThanOrEqual(1);
          await screen.unmount();
        }
  });

  test('goes to the other side without room, and stays in the window', async () => {
    await render(
      <div ref={at('inset: auto 8px 8px auto')}>
        <Simple>{many(10)}</Simple>
      </div>,
    );
    await button().click();
    const list = box(lists()[0] ?? document.body);
    expect(list.bottom).toBe(box(button().element()).top - 4);
    expect(list.right).toBeLessThanOrEqual(992);
  });

  test.each(['top', 'bottom'] as const)(
    'a list that becomes higher does not go over its button, %s',
    async (side) => {
      function Loads(): ReactElement {
        const [count, setCount] = useState(2);
        return (
          <div ref={at('inset: 340px auto auto 300px')}>
            <Simple side={side}>
              <MenuCheckboxItem onCheckedChange={(on) => setCount(on ? 40 : 6)}>More</MenuCheckboxItem>
              {many(count)}
            </Simple>
          </div>
        );
      }
      await render(<Loads />);
      await button().click();
      const from = box(button().element());
      const check = async (): Promise<void> => {
        await wait(30);
        const list = box(lists()[0] ?? document.body);
        if (side === 'top') expect(list.bottom).toBe(from.top - 4);
        else expect(list.top).toBe(from.bottom + 4);
        expect(list.top).toBeGreaterThanOrEqual(8);
        expect(list.bottom).toBeLessThanOrEqual(692);
      };
      await check();
      const more = page.getByRole('menuitemcheckbox');
      await more.click();
      await check();
      const [list] = lists();
      expect(list?.scrollHeight).toBeGreaterThan(list?.clientHeight ?? 0);
      await more.click();
      await check();
    },
  );

  test('a layout class gives the width', async () => {
    const sheet = document.createElement('style');
    sheet.textContent = '.wide { inline-size: 440px } .narrow { inline-size: 100px }';
    document.head.append(sheet);
    onTestFinished(() => sheet.remove());
    for (const [name, width] of [
      ['wide', 440],
      ['narrow', 100],
    ] as const) {
      const screen = await render(<Simple defaultOpen className={name} />);
      await expect.poll(() => lists().length).toBe(1);
      expect(box(lists()[0] ?? document.body).width).toBe(width);
      await screen.unmount();
    }
  });

  test('follows its button, and the page does not scroll', async () => {
    await render(
      <div ref={(element) => element?.style.setProperty('height', '3000px')}>
        <Simple />
      </div>,
    );
    await button().click();
    const [list = document.body] = lists();
    const before = box(list).top;
    list.dispatchEvent(new WheelEvent('wheel', { deltaY: 50, bubbles: true, cancelable: true }));
    const outside = new WheelEvent('wheel', { deltaY: 50, bubbles: true, cancelable: true });
    document.body.dispatchEvent(outside);
    expect(outside.defaultPrevented).toBe(true);
    window.scrollTo(0, 20);
    await expect.poll(() => Math.round(box(list).top)).toBe(Math.round(before - 20));
    window.scrollTo(0, 0);
  });
});

describe('the keys', () => {
  test('that the menu uses do not reach the page, and all others do', async () => {
    const got: string[] = [];
    const listen = (event: Event): void => {
      if (event instanceof KeyboardEvent) got.push(`${event.type} ${event.key}`);
    };
    for (const type of ['keydown', 'keyup'] as const)
      for (const target of [window, document, document.body]) target.addEventListener(type, listen);
    onTestFinished(() => {
      for (const type of ['keydown', 'keyup'] as const)
        for (const target of [window, document, document.body]) target.removeEventListener(type, listen);
    });
    const run = vi.fn<() => void>();
    await render(
      <Simple>
        <MenuItem onClick={run}>Copy</MenuItem>
        <MenuSubmenu label="Share">
          <MenuItem>By mail</MenuItem>
        </MenuSubmenu>
      </Simple>,
    );
    await openByKey();
    got.length = 0;
    await userEvent.keyboard('{ArrowDown}{ArrowUp}{End}{Home}{ArrowRight}s');
    await userEvent.keyboard('{ArrowRight}{Escape}');
    await userEvent.keyboard('{Escape}');
    expect(lists()).toHaveLength(0);
    expect(got).toEqual([]);
    await openByKey();
    got.length = 0;
    await userEvent.keyboard(' ');
    expect(run).toHaveBeenCalledOnce();
    // The rest of the key does not press the button, which has the focus now.
    await wait(50);
    expect(lists()).toHaveLength(0);
    expect(got).toEqual([]);
    await openByKey();
    got.length = 0;
    await userEvent.keyboard('{Control>}m{/Control}');
    expect(got).toContain('keydown m');
    // After the menu, all keys go to the page again.
    await userEvent.keyboard('{Escape}');
    got.length = 0;
    await userEvent.keyboard('{Escape}');
    expect(got).toContain('keydown Escape');
  });

  test('Tab closes the menu and goes on from the button', async () => {
    const change = vi.fn<Change>();
    await render(
      <>
        <Simple onOpenChange={change} />
        <Button>Next</Button>
      </>,
    );
    await openByKey();
    await userEvent.tab();
    expect(lists()).toHaveLength(0);
    await expect.element(button('Next')).toHaveFocus();
    expect(change).toHaveBeenLastCalledWith(false, because('focus'));
  });

  test('the arrow keys open the menu at its first or last item', async () => {
    await render(<Simple />);
    button().element().focus();
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(item('Move')).toHaveFocus();
    await userEvent.keyboard('{Escape}{ArrowDown}');
    await expect.element(item('Copy')).toHaveFocus();
    // The end comes after the start.
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(item('Move')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(item('Copy')).toHaveFocus();
  });

  test('letters find an item', async () => {
    await render(
      <Simple>
        {['Save', 'Send', 'Send to all', 'Print', 'Search'].map((name) => (
          <MenuItem key={name}>{name}</MenuItem>
        ))}
      </Simple>,
    );
    await openByKey();
    await userEvent.keyboard('se');
    await expect.element(item('Send').first()).toHaveFocus();
    await userEvent.keyboard('nd t');
    await expect.element(item('Send to all')).toHaveFocus();
    await wait(550);
    await userEvent.keyboard('sss');
    await expect.element(item('Send').first()).toHaveFocus();
  });
});

describe('the mouse', () => {
  test('goes from the button to an item without letting go', async () => {
    const run = vi.fn<() => void>();
    await render(
      <Simple>
        <MenuItem onClick={run}>Copy</MenuItem>
      </Simple>,
    );
    const from = button().element();
    const { x, y } = box(from);
    mouse('pointerdown', from, x + 5, y + 5);
    mouse('mousedown', from, x + 5, y + 5);
    // It is open before the button of the mouse is up.
    expect(lists()).toHaveLength(1);
    await wait(320);
    const copy = item('Copy').element();
    const to = box(copy);
    mouse('pointerup', copy, to.x + 20, to.y + 10);
    expect(run).toHaveBeenCalledOnce();
    expect(lists()).toHaveLength(0);
  });

  test('a press on the button closes the menu, and a press outside only closes it', async () => {
    const change = vi.fn<Change>();
    const press = vi.fn<() => void>();
    await render(
      <>
        <Simple onOpenChange={change} />
        <div ref={at('inset: 400px auto auto 500px')}>
          <Button onClick={press} onPointerDown={press}>
            Send
          </Button>
        </div>
      </>,
    );
    await button().click();
    await button().click();
    expect(lists()).toHaveLength(0);
    await button().click();
    await button('Send').click();
    expect(lists()).toHaveLength(0);
    expect(press).not.toHaveBeenCalled();
    await expect.element(button()).toHaveFocus();
    await button('Send').click();
    expect(press).toHaveBeenCalledTimes(2);
    expect(change.mock.calls.map(([open, { reason }]) => [open, reason])).toEqual([
      [true, 'press'],
      [false, 'press'],
      [true, 'press'],
      [false, 'outside'],
    ]);
  });

  test('a press on the button of a different menu opens that one at once', async () => {
    await render(
      <>
        <Simple />
        <div ref={at('inset: 100px auto auto 500px')}>
          <Menu trigger={<Button>Other</Button>}>
            <MenuItem>Print</MenuItem>
          </Menu>
        </div>
      </>,
    );
    await button().click();
    await button('Other').click();
    await expect.element(item('Print')).toBeVisible();
    expect(lists()).toHaveLength(1);
    await expect.element(button()).toHaveAttribute('aria-expanded', 'false');
    await expect.element(button('Other')).toHaveAttribute('aria-expanded', 'true');
  });

  test('the highlight goes with the mouse, and goes away with it', async () => {
    await render(<Simple />);
    await openByKey();
    await userEvent.hover(item('Move'));
    await expect.element(item('Move')).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(item('Copy')).toHaveFocus();
    await userEvent.hover(document.documentElement, { position: { x: 900, y: 600 } });
    await expect.poll(() => document.activeElement).toBe(lists()[0]);
  });
});

const runs = ['a', 'b', 'c'] as const;
type Run = (typeof runs)[number];

function Runs({
  onRun,
  onOpen,
  children,
  ...rest
}: {
  onRun?: (what: string) => void;
  onOpen?: (run: Run) => void;
  onOpenChange?: Change;
  children?: ReactNode;
}): ReactElement {
  const menu = useMenu<Run>();
  return (
    <>
      <RowList label="Runs">
        {runs.map((run) => (
          <Row
            key={run}
            {...menu.area(run)}
            onClick={() => onOpen?.(run)}
            actions={[{ label: `Menu ${run}`, icon: <MoreIcon />, ...menu.button(run) }]}
          >
            Run {run}
          </Row>
        ))}
      </RowList>
      <SharedMenu menu={menu} align="end" {...rest}>
        {(run) => (
          <>
            <MenuItem onClick={() => onRun?.(`copy ${run}`)}>Copy {run}</MenuItem>
            <MenuItem tone="danger">Delete</MenuItem>
          </>
        )}
      </SharedMenu>
      {children}
    </>
  );
}

describe('one menu for many buttons', () => {
  test('gives the items the key of the button', async () => {
    const run = vi.fn<(what: string) => void>();
    await render(<Runs onRun={run} />);
    expect(document.querySelectorAll('.nd-menu, .nd-positioner')).toHaveLength(0);
    for (const name of ['b', 'c']) {
      await userEvent.hover(button(`Run ${name}`));
      await button(`Menu ${name}`).click();
      await expect.element(button(`Menu ${name}`)).toHaveAttribute('aria-expanded', 'true');
      const list = box(lists()[0] ?? document.body);
      // The row goes to the edge of the window here, and a menu keeps 8 px to it.
      const end = Math.min(box(button(`Menu ${name}`).element()).right, window.innerWidth - 8);
      expect(Math.abs(list.right - end)).toBeLessThanOrEqual(1);
      await item(`Copy ${name}`).click();
      expect(run).toHaveBeenLastCalledWith(`copy ${name}`);
      await expect.element(button(`Menu ${name}`)).toHaveAttribute('aria-expanded', 'false');
      await expect.element(button(`Menu ${name}`)).toHaveFocus();
    }
  });

  test('has the same items on a right click, and marks the row', async () => {
    const opened = vi.fn<(run: Run) => void>();
    await render(<Runs onOpen={opened} />);
    const row = button('Run b');
    await row.click({ button: 'right', position: { x: 60, y: 10 } });
    await expect.element(item('Copy b')).toBeVisible();
    const line = row.element().closest('li');
    expect(line?.hasAttribute('data-nd-area-open')).toBe(true);
    const from = box(row.element());
    const list = box(lists()[0] ?? document.body);
    expect(Math.abs(list.left - from.left - 60)).toBeLessThanOrEqual(1);
    expect(Math.abs(list.top - from.top - 10)).toBeLessThanOrEqual(1);
    // A right click on a different row takes the menu there.
    await userEvent.keyboard('{Escape}');
    await button('Run a').click({ button: 'right', position: { x: 5, y: 5 } });
    await expect.element(item('Copy a')).toBeVisible();
    expect(line?.hasAttribute('data-nd-area-open')).toBe(false);
    expect(lists()).toHaveLength(1);
    expect(opened).not.toHaveBeenCalled();
  });

  test('a right click works on the actions of a row too, and the list has only its rows', async () => {
    await render(<Runs />);
    const list = page.getByRole('list').element();
    expect([...list.children].map((child) => child.tagName)).toEqual(['LI', 'LI', 'LI']);
    await userEvent.hover(button('Run b'));
    await button('Menu b').click({ button: 'right' });
    await expect.element(item('Copy b')).toBeVisible();
    await expect.element(button('Menu b')).toHaveAttribute('aria-expanded', 'false');
  });

  test('a row in a list can have a context menu of its own, and can open a menu', async () => {
    const pressed = vi.fn<() => void>();
    await render(
      <RowList label="Runs">
        <ContextMenu
          trigger={
            <Row onClick={pressed} actions={[{ label: 'Stop', icon: <MoreIcon />, onClick: pressed }]}>
              First
            </Row>
          }
        >
          <MenuItem>Copy</MenuItem>
        </ContextMenu>
        <Menu trigger={<Row>Second</Row>}>
          <MenuItem>Print</MenuItem>
        </Menu>
      </RowList>,
    );
    const list = page.getByRole('list').element();
    expect([...list.children].map((child) => child.tagName)).toEqual(['LI', 'LI']);
    await userEvent.hover(button('First'));
    await button('Stop').click({ button: 'right' });
    await expect.element(item('Copy')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    expect(pressed).not.toHaveBeenCalled();
    await expect.element(button('Second')).toHaveAttribute('aria-expanded', 'false');
    await button('Second').click();
    await expect.element(item('Print')).toBeVisible();
    await expect.element(button('Second')).toHaveAttribute('aria-expanded', 'true');
  });

  test('the application can refuse the opening, and knows the reason', async () => {
    const change = vi.fn<Change>((_, details) => details.cancel());
    await render(<Runs onOpenChange={change} />);
    await button('Run a').click({ button: 'right' });
    await button('Menu a').click();
    expect(lists()).toHaveLength(0);
    expect(change.mock.calls).toEqual([
      [true, because('press')],
      [true, because('press')],
    ]);
  });

  test('gives the focus back to a button that was drawn again', async () => {
    await render(<Again />);
    await openByKey();
    await userEvent.keyboard('{Enter}{Escape}');
    expect(lists()).toHaveLength(0);
    await expect.element(button()).toHaveFocus();
  });
});

describe('a context menu', () => {
  test.each(['{ContextMenu}', '{Shift>}{F10}{/Shift}'])(
    'opens at the row with the focus: %s',
    async (keys) => {
      await render(<Runs />);
      button('Run a').element().focus();
      await userEvent.keyboard('{ArrowDown}');
      await expect.element(button('Run b')).toHaveFocus();
      await userEvent.keyboard(keys);
      await expect.element(item('Copy b')).toHaveFocus();
      expect(lists()).toHaveLength(1);
      const row = box(button('Run b').element());
      const list = box(lists()[0] ?? document.body);
      expect(list.top - row.bottom).toBeLessThanOrEqual(5);
      expect(Math.abs(list.left - row.left)).toBeLessThanOrEqual(8);
      await userEvent.keyboard('{Escape}');
      await expect.element(button('Run b')).toHaveFocus();
    },
  );

  test('opens with a long press, and does not press the row', async () => {
    const opened = vi.fn<(run: Run) => void>();
    const run = vi.fn<(what: string) => void>();
    await render(<Runs onOpen={opened} onRun={run} />);
    const row = button('Run b').element();
    const { x, y } = box(row);
    touch(row, 'pointerdown', x + 30, y + 10);
    await wait(300);
    expect(lists()).toHaveLength(0);
    await expect.poll(() => lists().length).toBe(1);
    lift(row, x + 30, y + 10);
    expect(lists()).toHaveLength(1);
    expect(opened).not.toHaveBeenCalled();
    // A normal press works in the menu.
    const copy = item('Copy b').element();
    const to = box(copy);
    touch(copy, 'pointerdown', to.x + 30, to.y + 10);
    lift(copy, to.x + 30, to.y + 10);
    expect(run).toHaveBeenCalledExactlyOnceWith('copy b');
    // And on the row
    touch(row, 'pointerdown', x + 30, y + 10);
    lift(row, x + 30, y + 10);
    expect(opened).toHaveBeenCalledExactlyOnceWith('b');
  });

  // Real touches, so the browser sends all of its own events too.
  test.runIf(server.browser === 'chromium').each([
    ['stays', 0, 0, 0],
    ['shakes before the menu opens and after it', 7, 0, 9],
    ['shakes to the side', 0, 14, 0],
    ['goes far on the same item', 0, 40, 0],
  ] as const)('a finger that opened the menu runs nothing if it %s', async (_, before, right, down) => {
    onTestFinished(async () => {
      await cdp().send('Emulation.setTouchEmulationEnabled', { enabled: false });
      await page.viewport(1024, 768);
    });
    // So low that the menu lies over the finger
    await page.viewport(390, 130);
    await cdp().send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    await render(<Runs />);
    const ran: string[] = [];
    const listen = ({ target }: MouseEvent): void => {
      const row = target instanceof Element ? target.closest('[role=menuitem]') : null;
      if (row) ran.push(row.textContent);
    };
    document.addEventListener('click', listen);
    onTestFinished(() => document.removeEventListener('click', listen));
    const row = box(button('Run b').element());
    const frame = window.frameElement?.getBoundingClientRect() ?? { left: 0, top: 0 };
    const pointAt = (x: number, y: number) => ({ touchPoints: [{ x: frame.left + x, y: frame.top + y }] });
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: ReturnType<typeof pointAt>) =>
      cdp().send('Input.dispatchTouchEvent', { type, ...points });
    const [x, y] = [row.left + 280, row.top + row.height / 2];
    await send('touchStart', pointAt(x, y));
    if (before > 0) await send('touchMove', pointAt(x, y + before));
    await expect.poll(() => lists().length, { timeout: 2000 }).toBe(1);
    await wait(400);
    expect(under(x, y)).toBe('Delete');
    if (right || down) await send('touchMove', pointAt(x + right, y + down));
    await send('touchEnd', { touchPoints: [] });
    await wait(100);
    expect(ran).toEqual([]);
    expect(lists()).toHaveLength(1);
  });

  test('a finger that goes from the row to an item runs it', async () => {
    const run = vi.fn<(what: string) => void>();
    await render(<Runs onRun={run} />);
    const row = button('Run b').element();
    const { x, y } = box(row);
    touch(row, 'pointerdown', x + 30, y + 10);
    await expect.poll(() => lists().length).toBe(1);
    await wait(350);
    const copy = box(item('Copy b').element());
    // Near the place of the press, it can be a finger that shakes.
    touch(row, 'pointerup', copy.x + 30, copy.y + copy.height / 2);
    expect(run).toHaveBeenCalledExactlyOnceWith('copy b');
    expect(lists()).toHaveLength(0);
  });

  test('a finger that moves does not open it', async () => {
    await render(<Runs />);
    const row = button('Run b').element();
    const { x, y } = box(row);
    touch(row, 'pointerdown', x + 30, y + 10);
    touch(row, 'pointermove', x + 30, y + 40);
    await wait(600);
    expect(lists()).toHaveLength(0);
  });

  test('leaves the menu of the browser to a field', async () => {
    await render(
      <ContextMenu
        trigger={
          <div>
            <TextInput aria-label="Name" />
          </div>
        }
      >
        <MenuItem>Copy</MenuItem>
      </ContextMenu>,
    );
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    page.getByRole('textbox').element().dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(lists()).toHaveLength(0);
  });

  test('stays in the window', async () => {
    await render(
      <ContextMenu trigger={<div ref={at('inset: 0')}>Area</div>}>
        {Array.from({ length: 12 }, (_, index) => (
          <MenuItem key={index}>Item {index}</MenuItem>
        ))}
      </ContextMenu>,
    );
    for (const position of [
      { x: 990, y: 690 },
      { x: 500, y: 350 },
      { x: 2, y: 2 },
    ]) {
      await page.getByText('Area').click({ button: 'right', position });
      await expect.poll(() => lists().length).toBe(1);
      const { left, top, right, bottom } = box(lists()[0] ?? document.body);
      expect(Math.min(left, top)).toBeGreaterThanOrEqual(0);
      expect(right).toBeLessThanOrEqual(1000);
      expect(bottom).toBeLessThanOrEqual(700);
      await userEvent.keyboard('{Escape}');
    }
  });
});

describe('with other parts', () => {
  const around: Record<string, (menu: ReactNode) => ReactElement> = {
    dialog: (menu) => (
      <Dialog defaultOpen title="Settings">
        {menu}
      </Dialog>
    ),
    popover: (menu) => (
      <Popover defaultOpen title="Settings" trigger={<Button>Open</Button>}>
        {menu}
      </Popover>
    ),
  };

  test.each(Object.keys(around))('a menu in a %s closes alone', async (name) => {
    const run = vi.fn<() => void>();
    await render(
      around[name]?.(
        <Simple>
          <MenuItem onClick={run}>Copy</MenuItem>
          <MenuSubmenu label="Share">
            <MenuItem onClick={run}>By mail</MenuItem>
          </MenuSubmenu>
        </Simple>,
      ) ?? null,
    );
    const outer = page.getByRole('dialog');
    await expect.element(outer).toBeVisible();
    await expect.poll(() => outer.element().contains(document.activeElement)).toBe(true);
    await openByKey();
    await expect.element(item('Copy')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}{ArrowRight}');
    await expect.element(item('By mail')).toHaveFocus();
    await wait(50);
    await expect.element(item('By mail')).toHaveFocus();
    await userEvent.keyboard('{Escape}{Escape}');
    expect(lists()).toHaveLength(0);
    await expect.element(outer).toBeVisible();
    await expect.element(button()).toHaveFocus();
    // A press outside of the menu closes only the menu, also on the page behind the dialog.
    await button().click();
    await userEvent.click(document.documentElement, { position: { x: 990, y: 690 } });
    expect(lists()).toHaveLength(0);
    await wait(50);
    await expect.element(outer).toBeVisible();
    await button().click();
    await userEvent.hover(item('Share'));
    await item('By mail').click();
    expect(run).toHaveBeenCalledOnce();
    await wait(50);
    await expect.element(outer).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(outer).not.toBeInTheDocument();
  });

  test('the button can have a tooltip', async () => {
    await render(
      <Menu
        trigger={
          <Tooltip text="More actions">
            <IconButton label="More">
              <MoreIcon />
            </IconButton>
          </Tooltip>
        }
      >
        <MenuItem>Copy</MenuItem>
      </Menu>,
    );
    await button('More').click();
    await expect.element(page.getByRole('menu', { name: 'More' })).toBeVisible();
    await expect.element(page.getByRole('tooltip')).not.toBeInTheDocument();
  });

  test('a button that is off opens nothing', async () => {
    await render(
      <Menu trigger={<Button busy>Actions</Button>}>
        <MenuItem>Copy</MenuItem>
      </Menu>,
    );
    await userEvent.click(button(), { force: true });
    button().element().focus();
    await userEvent.keyboard('{Enter}{ArrowDown}');
    expect(lists()).toHaveLength(0);
  });

  test('a menu in the content of a menu closes alone', async () => {
    await render(
      <Simple>
        <MenuItem>Copy</MenuItem>
        <MenuContent label="Format">
          <Menu trigger={<Button>PDF</Button>}>
            <MenuItem>CSV</MenuItem>
          </Menu>
        </MenuContent>
      </Simple>,
    );
    await button().click();
    await button('PDF').click();
    await expect.element(item('CSV')).toBeVisible();
    await button('PDF').click();
    expect(lists()).toHaveLength(1);
    await button('PDF').click();
    await item('CSV').click();
    expect(lists()).toHaveLength(1);
    await button('PDF').click();
    await userEvent.keyboard('{Escape}');
    expect(lists()).toHaveLength(1);
    await userEvent.keyboard('{Escape}');
    expect(lists()).toHaveLength(0);
  });

  test('works the same in the strict mode of React', async () => {
    const steps: string[] = [];
    await render(
      <StrictMode>
        <Simple
          onOpenChange={(open) => steps.push(open ? 'open' : 'close')}
          onClosed={() => steps.push('closed')}
        >
          <MenuItem onClick={() => steps.push('run')}>Copy</MenuItem>
          <MenuSubmenu label="Share">
            <MenuItem onClick={() => steps.push('share')}>By mail</MenuItem>
          </MenuSubmenu>
        </Simple>
      </StrictMode>,
    );
    await openByKey();
    await expect.element(item('Copy')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect.element(button()).toHaveFocus();
    await openByKey();
    await userEvent.keyboard('{ArrowDown}{ArrowRight}{Enter}');
    await expect.element(button()).toHaveFocus();
    expect(steps).toEqual(['open', 'close', 'closed', 'run', 'open', 'close', 'closed', 'share']);
  });

  test('a group has its name', async () => {
    await render(
      <Simple defaultOpen>
        <MenuGroup label="Report">
          <MenuItem>Copy</MenuItem>
        </MenuGroup>
      </Simple>,
    );
    await expect.element(page.getByRole('group', { name: 'Report' })).toBeVisible();
  });
});

describe('a closed menu', () => {
  test('has no nodes, makes no items and adds no listeners', async () => {
    const made = vi.fn<() => ReactNode>(() => <MenuItem>Copy</MenuItem>);
    // The listeners of the page are there after the first menu.
    const first = await render(<Simple />);
    await first.unmount();
    const listeners: string[] = [];
    const targets = [window, document, document.body];
    for (const target of targets) {
      const add = target.addEventListener.bind(target);
      const remove = target.removeEventListener.bind(target);
      vi.spyOn(target, 'addEventListener').mockImplementation(
        (
          type: string,
          run: EventListenerOrEventListenerObject,
          options?: AddEventListenerOptions | boolean,
        ) => {
          listeners.push(type);
          add(type, run, options);
        },
      );
      vi.spyOn(target, 'removeEventListener').mockImplementation(
        (
          type: string,
          run: EventListenerOrEventListenerObject,
          options?: AddEventListenerOptions | boolean,
        ) => {
          const index = listeners.indexOf(type);
          if (index >= 0) listeners.splice(index, 1);
          remove(type, run, options);
        },
      );
    }
    const observed = vi.spyOn(ResizeObserver.prototype, 'observe');
    onTestFinished(() => {
      vi.restoreAllMocks();
    });
    const nodes = document.body.querySelectorAll('*').length;
    await render(
      <>
        {Array.from({ length: 20 }, (_, index) => (
          <ContextMenu
            key={index}
            trigger={
              <div>
                <Menu trigger={<button type="button">{index}</button>}>{made}</Menu>
              </div>
            }
          >
            {made}
          </ContextMenu>
        ))}
      </>,
    );
    // The container of the test, and a `div` and a button for each row
    expect(document.body.querySelectorAll('*').length - nodes).toBe(41);
    expect(made).not.toHaveBeenCalled();
    expect(observed).not.toHaveBeenCalled();
    // React listens for the selection one time in a page.
    const own = (): string[] => listeners.filter((type) => type !== 'selectionchange');
    expect(own()).toEqual([]);
    await page.getByRole('button', { name: '7', exact: true }).click();
    expect(made).toHaveBeenCalledOnce();
    expect(own()).toEqual(expect.arrayContaining(['pointermove', 'wheel', 'touchmove', 'scroll', 'resize']));
    await userEvent.keyboard('{Escape}');
    expect(lists()).toHaveLength(0);
    expect(document.querySelector('.nd-positioner')).toBeNull();
    expect(own()).toEqual([]);
  });

  test('the items have the present state each time it opens', async () => {
    await render(<Counts />);
    await button().click();
    await expect.element(item('Opened 1')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await button().click();
    await expect.element(item('Opened 2')).toBeVisible();
  });
});

const boxes = (selector: string): DOMRect[] =>
  [...document.querySelectorAll(selector)].map((part) => part.getBoundingClientRect());
const one = (values: readonly number[]): number => Math.max(...values) - Math.min(...values);
const middleOf = (part: Element | null): number => {
  const { top = 0, height = 0 } = part?.getBoundingClientRect() ?? {};
  return top + height / 2;
};

describe('a group with columns', () => {
  const plans = [
    {
      value: 'a',
      label: 'Small',
      detail: 'About 0.34 credits for each request, input only',
      cells: ['4', '20'],
    },
    { value: 'b', label: 'Medium', detail: 'For a team', cells: ['12.5', '62.5'] },
    { value: 'c', label: 'Large', cells: ['0.8', null] },
    { value: 'd', label: 'Your own' },
  ] as const;
  const Plans = ({ icons = false }: { icons?: boolean }): ReactElement => (
    <Menu defaultOpen trigger={<Button>Plan</Button>}>
      <MenuRadioGroup
        label="Plan"
        columns={['Input', 'Output']}
        columnsNote="Credits per 1M tokens"
        options={icons ? plans.map((plan) => ({ ...plan, icon: <CloseIcon /> })) : plans}
        defaultValue="b"
      />
      <MenuSeparator />
      <MenuRadioGroup label="Speed" options={[{ value: 'x', label: 'Normal' }]} defaultValue="x" />
    </Menu>
  );

  test.each([
    ['paper', 700, false],
    ['paper', 700, true],
    ['transit', 700, true],
    ['paper', 360, true],
  ] as const)(
    'all values end below the name of their column: %s, %i px, icons: %s',
    async (look, width, icons) => {
      setLook(look, 'light');
      await page.viewport(width, 700);
      await render(<Plans icons={icons} />);
      await document.fonts.ready;
      for (const place of [1, 2]) {
        // The name, and each row with two values
        const ends = boxes(`.nd-menu-cell:nth-child(${String(place)}):not([data-all])`).map(
          ({ right }) => right,
        );
        expect(ends).toHaveLength(4);
        expect(one(ends), `column ${String(place)}`).toBeLessThan(0.6);
      }
      const items = [...document.querySelectorAll('.nd-menu-columns .nd-menu-item')];
      expect(items).toHaveLength(4);
      for (const plan of items) {
        const text = plan.querySelector('.nd-menu-text');
        // On the line of the label, and the mark too
        expect(Math.abs(middleOf(plan.querySelector('.nd-menu-cell')) - middleOf(text))).toBeLessThan(2);
        if (icons)
          expect(Math.abs(middleOf(plan.querySelector('.nd-menu-icon')) - middleOf(text))).toBeLessThan(2.5);
      }
      // The marks of both groups stand at one place.
      expect(one(boxes('.nd-check').map(({ right }) => right))).toBeLessThan(0.6);
      // The detail goes below the values, so it has one line in a menu that has the room.
      if (width === 700) expect(boxes('.nd-menu-detail')[0]?.height).toBeLessThan(20);
      const [detail] = boxes('.nd-menu-detail');
      const [value] = boxes('.nd-menu-item .nd-menu-cell');
      expect(detail?.top).toBeGreaterThanOrEqual((value?.bottom ?? 0) - 3);
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
      await expectNoFaults();
    },
  );

  test('a screen reader hears the name of the column before each value, and one word for no value', async () => {
    await render(<Plans />);
    const names = page
      .getByRole('menuitemradio')
      .elements()

      .map((plan) => plan.textContent.replaceAll(/\s+/g, ' '));
    expect(names.slice(0, 4)).toEqual([
      'Small About 0.34 credits for each request, input only, Input 4, Output 20, Credits per 1M tokens',
      'Medium For a team, Input 12.5, Output 62.5, Credits per 1M tokens',
      'Large, Input 0.8, Output Unknown, Credits per 1M tokens',
      'Your own, Input, Output Unknown, Credits per 1M tokens',
    ]);
    await expect.element(page.getByRole('group', { name: 'Plan', exact: true })).toBeVisible();
  });
});
