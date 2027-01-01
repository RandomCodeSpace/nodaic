// The code of an open menu loads later. A person can press before it is here: no press is lost, and none counts two times.
import { useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type * as Code from '../src/components/menu-code.ts';
import type { Late } from '../src/components/late.ts';
import type * as Open from '../src/components/menu-open.ts';
import { Button, ContextMenu, Menu, MenuItem, SharedMenu, useMenu } from '../src/index.ts';
import { menuCode } from '../src/components/menu-code.ts';
import './setup.ts';

/** Each test starts with a page that has no code of a menu yet, and says when it comes. */
const network = vi.hoisted(() => {
  const state = {
    asked: 0,
    come: (): void => undefined,
    fail: (): void => undefined,
    reset: (): void => undefined,
  };
  return state;
});

vi.mock('../src/components/menu-code.ts', async (): Promise<typeof Code> => {
  const { late } = await import('../src/components/late.ts');
  let now: Late<typeof Open>;
  network.reset = () => {
    network.asked = 0;
    now = late(async () => {
      network.asked += 1;
      await new Promise<void>((come, fail) => {
        network.come = come;
        network.fail = () => fail(new Error('offline'));
      });
      return import('../src/components/menu-open.ts');
    });
  };
  network.reset();
  const mock: Late<typeof Open> = {
    use: (wanted) => now.use(wanted),
    useLost: () => now.useLost(),
    isLost: () => now.isLost(),
    now: () => now.now(),
    load: async () => now.load(),
  };
  return { menuCode: mock };
});

const menus = (): number => document.querySelectorAll('[role=menu]').length;
const button = page.getByRole('button', { name: 'Actions' });
const items = ['Copy', 'Rename', 'Remove'].map((name) => <MenuItem key={name}>{name}</MenuItem>);
const after = async (time: number): Promise<void> => new Promise((done) => setTimeout(done, time));
/** The code comes, and what it opens is in the page. */
const come = async (): Promise<void> => {
  network.come();
  await after(80);
};

function Actions({ onOpenChange }: { onOpenChange?: (open: boolean) => void }): ReactElement {
  return (
    <Menu trigger={<Button>Actions</Button>} onOpenChange={onOpenChange}>
      {items}
    </Menu>
  );
}

function Area({ onClick }: { onClick?: () => void }): ReactElement {
  return (
    <ContextMenu
      trigger={
        <button type="button" className="test-area-late" onClick={onClick}>
          Area
        </button>
      }
    >
      {items}
    </ContextMenu>
  );
}

function Rows(): ReactElement {
  const menu = useMenu();
  return (
    <>
      {['a', 'b'].map((key) => (
        <Button key={key} {...menu.button(key)}>
          Row {key}
        </Button>
      ))}
      <SharedMenu menu={menu}>{(key) => <MenuItem>Open {key}</MenuItem>}</SharedMenu>
    </>
  );
}

/** A list with a context menu for each row. More rows can come before the first one. */
function Threads(): ReactElement {
  const menu = useMenu();
  const [first, setFirst] = useState(0);
  const names = Array.from({ length: 30 - first }, (_, at) => `Thread ${String(at + first)}`);
  return (
    <>
      <div
        className="test-threads"
        ref={(box) => box?.setAttribute('style', 'height: 300px; overflow: auto')}
      >
        {names.map((name) => (
          <div key={name} {...menu.area(name)} ref={(row) => row?.setAttribute('style', 'height: 40px')}>
            {name}
          </div>
        ))}
      </div>
      <div className="test-beside" ref={(box) => box?.setAttribute('style', 'height: 60px; overflow: auto')}>
        <p ref={(text) => text?.setAttribute('style', 'height: 400px')}>Beside</p>
      </div>
      <button type="button" className="test-more" onClick={() => setFirst(-3)}>
        More rows
      </button>
      <SharedMenu menu={menu}>{(key) => <MenuItem>Remove {key}</MenuItem>}</SharedMenu>
    </>
  );
}

function Again(): ReactElement {
  const menu = useMenu();
  const [turn, setTurn] = useState(0);
  return (
    <>
      <Button key={turn} {...menu.button('a')}>
        Actions
      </Button>
      <button type="button" className="test-again" onClick={() => setTurn(turn + 1)}>
        Again
      </button>
      <SharedMenu menu={menu}>{() => items}</SharedMenu>
    </>
  );
}

function OpenByApplication({
  start,
  onChange,
}: {
  start: boolean;
  onChange: (open: boolean) => void;
}): ReactElement {
  const [open, setOpen] = useState(start);
  const change = (next: boolean): void => {
    setOpen(next);
    onChange(next);
  };
  return (
    <>
      <input aria-label="Text" />
      <button type="button" className="test-open" onClick={() => setOpen(true)}>
        Open
      </button>
      <Menu open={open} onOpenChange={change} trigger={<Button>Actions</Button>}>
        {items}
      </Menu>
    </>
  );
}

const lost = 'Loading failed. Open it again to try once more.';
const find = (selector: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
};
const area = (): HTMLElement => find('.test-area-late');
const below = (): number => find('.test-below').getBoundingClientRect().top;
const send = (target: Element, type: string, more: PointerEventInit = {}): boolean =>
  target.dispatchEvent(
    new PointerEvent(type, { bubbles: true, cancelable: true, clientX: 60, clientY: 70, ...more }),
  );

const rightClick = (): boolean => send(area(), 'contextmenu', { button: 2 });

beforeEach(async () => {
  network.reset();
  await page.viewport(800, 600);
});
afterEach(async () => {
  // What still waits must not open in the next test.
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await come();
});

// The first test of this file, because the page stops to listen when the code is here.
test('the code comes when the page has time, and with the pointer or the focus on a button', async () => {
  // A busy computer can have no time for many seconds. Safari has no such function.
  if ('requestIdleCallback' in window)
    vi.spyOn(window, 'requestIdleCallback').mockImplementation((run) =>
      window.setTimeout(() => run({ didTimeout: false, timeRemaining: () => 50 }), 100),
    );
  // The pointer of the test before can be at the place of the button, and it would ask before the page has time.
  const beside = <p className="test-beside">Beside</p>;
  const screen = await render(beside);
  await userEvent.hover(find('.test-beside'));
  await screen.rerender(
    <>
      {beside}
      <Actions />
    </>,
  );
  await expect.poll(() => network.asked).toBe(1);
  const again = async (): Promise<number> => {
    network.fail();
    await after(30);
    return network.asked;
  };
  let asked = await again();
  await userEvent.hover(find('.test-beside'));
  expect(network.asked).toBe(asked);
  await userEvent.hover(button);
  await expect.poll(() => network.asked).toBe(asked + 1);
  asked = await again();
  button.element().focus();
  expect(network.asked).toBe(asked + 1);
  expect(menus()).toBe(0);
});

describe('a press before the code is here', () => {
  test('of the mouse opens the menu one time, also after more presses', async () => {
    const change = vi.fn<(open: boolean) => void>();
    await render(<Actions onOpenChange={change} />);
    await button.click();
    await button.click();
    await button.click();
    expect(menus()).toBe(0);
    await expect.element(button).toHaveAttribute('aria-expanded', 'false');
    expect(change).not.toHaveBeenCalled();
    await come();
    expect(menus()).toBe(1);
    await expect.element(button).toHaveAttribute('aria-expanded', 'true');
    expect(change.mock.calls.map(([open]) => open)).toEqual([true]);
    // The next one closes it, as always.
    await button.click();
    expect(menus()).toBe(0);
    await expect.element(button).toHaveFocus();
  });

  test.each([
    ['{Enter}', 'Copy'],
    [' ', 'Copy'],
    ['{ArrowDown}', 'Copy'],
    ['{ArrowUp}', 'Remove'],
  ])('of the key "%s" opens it, with the focus on "%s"', async (key, name) => {
    await render(<Actions />);
    button.element().focus();
    await userEvent.keyboard(key);
    await userEvent.keyboard(key);
    expect(menus()).toBe(0);
    await come();
    expect(menus()).toBe(1);
    await expect.element(page.getByRole('menuitem', { name })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(menus()).toBe(0);
    await expect.element(button).toHaveFocus();
  });

  test('a right click never shows the menu of the browser, and the last place counts', async () => {
    await render(<Area />);
    expect(send(area(), 'contextmenu', { button: 2 })).toBe(false);
    expect(send(area(), 'contextmenu', { button: 2, clientX: 120, clientY: 90 })).toBe(false);
    expect(menus()).toBe(0);
    await come();
    expect(menus()).toBe(1);
    const { left, top } = page.getByRole('menu').element().getBoundingClientRect();
    expect([Math.round(left), Math.round(top)]).toEqual([120, 90]);
  });

  test('the menu key opens it at the area', async () => {
    await render(<Area />);
    area().focus();
    await userEvent.keyboard('{ContextMenu}');
    await come();
    expect(menus()).toBe(1);
    await expect.element(page.getByRole('menuitem', { name: 'Copy' })).toHaveFocus();
  });

  test('a long press opens it, and the finger that goes up presses nothing', async () => {
    const press = vi.fn<() => void>();
    await render(<Area onClick={press} />);
    const finger = { pointerType: 'touch', isPrimary: true };
    send(area(), 'pointerdown', finger);
    await after(600);
    send(area(), 'pointerup', finger);
    send(area(), 'click', { ...finger, detail: 1 });
    expect(menus()).toBe(0);
    await come();
    expect(menus()).toBe(1);
    expect(press).not.toHaveBeenCalled();
  });

  test('a finger that is still down when it comes does not press the item below it', async () => {
    await render(<Area />);
    const finger = { pointerType: 'touch', isPrimary: true };
    send(area(), 'pointerdown', finger);
    await after(600);
    await come();
    expect(menus()).toBe(1);
    await after(320);
    send(document.elementFromPoint(66, 80) ?? document.body, 'pointerup', {
      ...finger,
      clientX: 66,
      clientY: 80,
    });
    expect(menus()).toBe(1);
  });

  test.each([
    ['a button', async () => button.click()],
    ['an area', () => void send(area(), 'contextmenu', { button: 2 })],
  ])('takes no key of a person who types on: %s', async (_, press) => {
    const run = vi.fn<() => void>();
    const danger = (
      <MenuItem tone="danger" onClick={run}>
        Delete
      </MenuItem>
    );
    await render(
      <>
        <input aria-label="Text" />
        <Menu trigger={<Button>Actions</Button>}>{danger}</Menu>
        <ContextMenu trigger={<div className="test-area-late">Area</div>}>{danger}</ContextMenu>
      </>,
    );
    const field = page.getByLabelText('Text');
    await field.click();
    await press();
    await userEvent.keyboard('a');
    await come();
    await userEvent.keyboard('d{Enter}');
    expect(menus()).toBe(0);
    expect(run).not.toHaveBeenCalled();
    await expect.element(field).toHaveFocus();
    await expect.element(field).toHaveValue('ad');
  });

  test.each(['Escape', 'Tab', 'a', 'press', 'text', 'window'])(
    'after it, "%s" says that the person does something else',
    async (what) => {
      await render(
        <>
          <Actions />
          <Button>Other</Button>
        </>,
      );
      await button.click();
      if (what === 'press') await page.getByRole('button', { name: 'Other' }).click();
      // For example from a voice, with no key
      else if (what === 'text') document.body.dispatchEvent(new InputEvent('input', { bubbles: true }));
      else if (what === 'window') window.dispatchEvent(new FocusEvent('blur'));
      else await userEvent.keyboard(what.length > 1 ? `{${what}}` : what);
      await come();
      expect(menus()).toBe(0);
    },
  );

  test('stays the wish of a person who presses only Shift or Control', async () => {
    await render(<Actions />);
    await button.click();
    await userEvent.keyboard('{Shift}{Control}');
    await come();
    expect(menus()).toBe(1);
  });

  test('says that it waits, but not for a short time', async () => {
    await render(
      <>
        <Actions />
        <Area />
      </>,
    );
    const color = (): string => getComputedStyle(button.element()).color;
    const { width } = button.element().getBoundingClientRect();
    const rest = color();
    await button.click();
    await expect.element(button).not.toHaveAttribute('aria-busy');
    await after(350);
    await expect.element(button).toHaveAttribute('aria-busy', 'true');
    // The words stay, and nothing gets a different size.
    expect([color(), button.element().getBoundingClientRect().width]).toEqual([rest, width]);
    expect(button.element().getAnimations({ subtree: true })).toEqual([]);
    send(area(), 'pointerdown', { button: 2 });
    await expect.element(button).not.toHaveAttribute('aria-busy');
    send(area(), 'contextmenu', { button: 2 });
    await after(350);
    expect(area().dataset['ndAreaOpen']).toBe('true');
    await userEvent.keyboard('{Escape}');
    expect(area().dataset['ndAreaOpen']).toBeUndefined();
  });

  test.each([
    ['the list scrolls', () => find('.test-threads').scrollBy(0, 150), 0],
    ['the page puts new rows before it', () => find('.test-more').click(), 0],
    ['a different part scrolls', () => find('.test-beside').scrollBy(0, 150), 1],
  ])('with the right button on a row: %s', async (_, move, opens) => {
    await render(<Threads />);
    const row = page.getByText('Thread 3', { exact: true }).element();
    const { left, top } = row.getBoundingClientRect();
    const at = { button: 2, clientX: left + 20, clientY: top + 20 };
    send(row, 'pointerdown', { ...at, pointerType: 'mouse' });
    send(row, 'contextmenu', at);
    move();
    await after(50);
    expect(row.getBoundingClientRect().top === top).toBe(opens === 1);
    await come();
    // A different row can be below the pointer now, and the menu would still be for the first one.
    expect(menus()).toBe(opens);
    if (opens) await expect.element(page.getByRole('menuitem', { name: 'Remove Thread 3' })).toBeVisible();
  });

  test('and then a step of the wheel opens nothing', async () => {
    await render(<Actions />);
    await button.click();
    button.element().dispatchEvent(new WheelEvent('wheel', { deltaY: 9, bubbles: true }));
    await come();
    expect(menus()).toBe(0);
  });

  test('of a second button opens only that one', async () => {
    await render(<Rows />);
    await page.getByRole('button', { name: 'Row a' }).click();
    await page.getByRole('button', { name: 'Row b' }).click();
    await come();
    expect(
      page
        .getByRole('menuitem')
        .elements()
        .map((one) => one.textContent),
    ).toEqual(['Open b']);
  });

  test('a row that is drawn again in the meantime still opens it', async () => {
    await render(<Again />);
    await button.click();
    find('.test-again').click();
    await come();
    expect(menus()).toBe(1);
    await expect.element(button).toHaveAttribute('aria-expanded', 'true');
  });
});

test('without a network the button stays usable, and the next press tries again', async () => {
  await render(<Actions />);
  await button.click();
  const { asked } = network;
  network.fail();
  await after(50);
  expect(menus()).toBe(0);
  await expect.element(button).toHaveAttribute('aria-expanded', 'false');
  await expect.element(page.getByRole('status')).toHaveTextContent(lost);
  await button.click();
  await expect.element(page.getByRole('status')).toHaveTextContent('');
  expect(network.asked).toBe(asked + 1);
  await come();
  expect(menus()).toBe(1);
});

test('without a network, a right click shows the menu of the browser after the first try', async () => {
  await render(<Area />);
  expect(rightClick()).toBe(false);
  network.fail();
  await expect.element(page.getByRole('status')).toHaveTextContent(lost);
  const { asked } = network;
  // It also tries the code again, and the menu does not come over that of the browser.
  expect(rightClick()).toBe(true);
  expect(network.asked).toBe(asked + 1);
  await come();
  expect(menus()).toBe(0);
  expect(rightClick()).toBe(false);
  expect(menus()).toBe(1);
});

test('a person who does something else says nothing about a lost code', async () => {
  await render(<Actions />);
  await button.click();
  await userEvent.keyboard('a');
  network.fail();
  await after(200);
  expect(document.querySelector('.nd-say')).toBeNull();
});

test.each(['starts open', 'opened by the application'])(
  'a menu that %s takes no key of a person who types',
  async (way) => {
    const change = vi.fn<(open: boolean) => void>();
    await render(<OpenByApplication start={way === 'starts open'} onChange={change} />);
    const field = page.getByLabelText('Text');
    await field.click();
    if (way !== 'starts open') find('.test-open').click();
    await userEvent.keyboard('a');
    await come();
    expect(menus()).toBe(0);
    await expect.element(field).toHaveFocus();
    expect(change.mock.lastCall?.[0]).toBe(false);
  },
);

test('a menu of the application says at its button that its code is lost, and does not come later', async () => {
  await render(<OpenByApplication start onChange={() => undefined} />);
  network.fail();
  await expect.element(page.getByRole('status')).toHaveTextContent(lost);
  // A different menu loads it.
  void menuCode.load();
  await come();
  expect(menus()).toBe(0);
  await button.click();
  expect(menus()).toBe(1);
});

test('a menu that is open from the start comes with the code, and moves nothing', async () => {
  await render(
    <>
      <Menu defaultOpen trigger={<Button>Actions</Button>}>
        {items}
      </Menu>
      <p className="test-below">Below</p>
    </>,
  );
  const before = below();
  expect(menus()).toBe(0);
  await come();
  expect(menus()).toBe(1);
  expect(below()).toBe(before);
  await expect.element(button).toHaveAttribute('aria-expanded', 'true');
});
