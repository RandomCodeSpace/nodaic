import { useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  BackProvider,
  Button,
  ConfirmDialog,
  ContextMenu,
  Dialog,
  Drawer,
  Menu,
  MenuCheckboxItem,
  MenuFoot,
  MenuGroup,
  MenuItem,
  MenuRadioGroup,
  MenuSubmenu,
  Reader,
  SharedMenu,
  StopTrack,
  useMenu,
} from '../src/index.ts';
import { finger, small } from './finger.ts';
import { movement, wait } from './popups.tsx';
import { expectNoFaults, setLook } from './setup.ts';

const chromium = navigator.userAgent.includes('Chrome');
const models = Array.from({ length: 12 }, (_, at) => ({
  value: `m${String(at)}`,
  label: `Model ${String(at + 1)}`,
  detail: 'For long work',
}));
const others = models.map(({ value, label }) => ({ value: `${value}x`, label: `${label} x` }));
const levels = [
  { value: 'low', label: 'Low' },
  { value: 'high', label: 'High' },
] as const;

const find = (selector: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
};
const box = (selector: string): DOMRect => find(selector).getBoundingClientRect();
const sheet = (): Element | null => document.querySelector('.nd-menu-sheet');
const trigger = page.getByRole('button', { name: 'Select a model' });
const menu = page.getByRole('menu', { name: 'Model' });

/** The menu asks for a finger. Only Chromium can act as a phone, so the others get the answer from here. */
function touch(): void {
  const real = window.matchMedia.bind(window);
  vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
    real(query.replace(' and (pointer: coarse)', '')),
  );
}

type Reasons = (open: boolean, details: { reason: string; cancel: () => void }) => void;

function Models({ change, first }: { change?: Reasons; first?: () => void }): ReactElement {
  return (
    <div ref={(element) => element?.style.setProperty('height', '3000px')}>
      <Menu
        phone="sheet"
        title="Model"
        trigger={<Button>Select a model</Button>}
        {...(change ? { onOpenChange: change } : {})}
      >
        <MenuItem onClick={first}>First</MenuItem>
        <MenuRadioGroup label="Large" options={models} defaultValue="m0" />
        <StopTrack label="Effort" options={levels} defaultValue="low" />
        <MenuCheckboxItem mark="switch">Read the web</MenuCheckboxItem>
        <MenuSubmenu label="Older models">
          <MenuItem onClick={first}>Atlas 1</MenuItem>
          <MenuSubmenu label="Very old">
            <MenuItem>Oak</MenuItem>
          </MenuSubmenu>
        </MenuSubmenu>
      </Menu>
    </div>
  );
}

/** What a window looks like on a phone. */
function look(): string[] {
  const { backgroundColor, borderRadius, padding, boxShadow, maxHeight } = getComputedStyle(
    find('.nd-modal'),
  );
  const { fontSize, fontWeight, lineHeight } = getComputedStyle(find('.nd-modal-title'));
  const ground = getComputedStyle(find('.nd-backdrop')).backgroundColor;
  const { right } = box('.nd-modal-close');
  return [
    backgroundColor,
    borderRadius,
    padding,
    boxShadow,
    maxHeight,
    fontSize,
    fontWeight,
    lineHeight,
    ground,
    String(right),
  ];
}

async function open(): Promise<void> {
  await trigger.click();
  await expect.element(menu).toBeVisible();
}

beforeEach(async () => {
  setLook('paper', 'light');
  movement('0s');
  await page.viewport(390, 700);
  touch();
});
afterEach(() => {
  vi.restoreAllMocks();
  movement('');
  document.documentElement.removeAttribute('dir');
});

describe('the form', () => {
  test('is a sheet at the bottom, with the title as its name', async () => {
    await render(<Models />);
    await open();
    const { left, right, bottom, top } = box('.nd-menu-sheet');
    expect([left, right, bottom]).toEqual([0, 390, 700]);
    expect(top).toBeGreaterThan(20);
    await expect.element(page.getByRole('heading', { name: 'Model' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Close' })).toBeVisible();
    // The menu has only items for a screen reader.
    expect(find('[role=menu]').querySelector('h2, .nd-modal-close')).toBeNull();
    // The words of the items stand below the first letter of the title.
    const range = document.createRange();
    range.selectNodeContents(find('.nd-menu-text'));
    expect(range.getBoundingClientRect().left).toBeCloseTo(box('.nd-modal-title').left, 0);
    await expectNoFaults();
  });

  test('is the same as the one of a Dialog', async () => {
    const dialog = await render(
      <Dialog defaultOpen title="Model">
        Text
      </Dialog>,
    );
    await expect.element(page.getByRole('dialog')).toBeVisible();
    const wanted = look();
    await dialog.unmount();
    await render(<Models />);
    await open();
    expect(look()).toEqual(wanted);
  });

  test.each([
    ['a wide window', 800, 700],
    ['a window of 30 rem', 480, 700],
  ])('is the normal menu in %s', async (_, width, height) => {
    await page.viewport(width, height);
    await render(<Models />);
    await trigger.click();
    await expect.element(page.getByRole('menu', { name: 'Select a model' })).toBeVisible();
    expect(sheet()).toBeNull();
    expect(document.querySelector('.nd-backdrop')).toBeNull();
  });

  test('without a finger or without `phone`, it stays the normal menu', async () => {
    await render(
      <Menu trigger={<Button>Select a model</Button>}>
        <MenuItem>First</MenuItem>
      </Menu>,
    );
    await trigger.click();
    await expect.element(page.getByRole('menu')).toBeVisible();
    expect(sheet()).toBeNull();
  });

  test('shows a line below its head only while it is scrolled', async () => {
    await render(<Models />);
    await open();
    const line = (): string => getComputedStyle(find('.nd-menu-body'), '::before').content;
    expect(line()).toBe('none');
    find('.nd-menu').scrollTop = 80;
    await expect.poll(line).toBe('""');
    expect(box('.nd-modal-title').bottom).toBeLessThanOrEqual(box('.nd-menu-body').top + 4);
  });

  test('after a turn of the phone, it is still there with its state', async () => {
    await render(<Models />);
    await open();
    await page.getByRole('menuitemcheckbox', { name: 'Read the web' }).click();
    await page.viewport(844, 390);
    const { left, right, top, bottom } = box('.nd-menu-sheet');
    expect(bottom).toBe(390);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(right - left).toBeLessThanOrEqual(512);
    expect(left).toBeCloseTo(844 - right, 0);
    await expect
      .element(page.getByRole('menuitemcheckbox', { name: 'Read the web' }))
      .toHaveAttribute('aria-checked', 'true');
    await page.viewport(390, 700);
    expect(box('.nd-menu-sheet').right).toBe(390);
  });
});

/** A menu whose first group has the name of the title, or not. */
const groups = (title: string): ReactElement => (
  <Menu phone="sheet" title={title} trigger={<Button>Open</Button>}>
    <MenuRadioGroup label="Permissions" options={levels} defaultValue="low" />
    <MenuGroup label="More">
      <MenuItem>First</MenuItem>
    </MenuGroup>
    <MenuGroup label="Permissions">
      <MenuItem>Second</MenuItem>
    </MenuGroup>
    <MenuSubmenu label="Older">
      <MenuGroup label="Older">
        <MenuItem>Third</MenuItem>
      </MenuGroup>
    </MenuSubmenu>
  </Menu>
);

const seen = (): string[] =>
  [...document.querySelectorAll<HTMLElement>('.nd-menu-label')]
    .filter((label) => label.checkVisibility({ visibilityProperty: true }))
    .map((label) => label.textContent);

describe('a first group with the name of the title', () => {
  test('shows it one time in the sheet, and keeps it for a screen reader', async () => {
    const { rerender } = await render(groups('Permissions'));
    await page.getByRole('button', { name: 'Open' }).click();
    await expect.element(page.getByRole('menu', { name: 'Permissions' })).toBeVisible();
    // The third group is not below the title, so its label says something.
    expect(seen()).toEqual(['More', 'Permissions']);
    expect(page.getByRole('group', { name: 'Permissions' }).elements()).toHaveLength(2);
    await expectNoFaults();
    await rerender(groups('Rights'));
    expect(seen()).toEqual(['Permissions', 'More', 'Permissions']);
    await rerender(groups('Permissions'));
    await page.getByRole('menuitem', { name: 'Older' }).click();
    await expect.element(page.getByRole('group', { name: 'Older' })).toBeInTheDocument();
    expect(seen()).toEqual([]);
  });

  test('changes nothing in the normal menu', async () => {
    await page.viewport(800, 700);
    await render(groups('Permissions'));
    await page.getByRole('button', { name: 'Open' }).click();
    await expect.element(page.getByRole('menu')).toBeVisible();
    expect(seen()).toEqual(['Permissions', 'More', 'Permissions']);
  });
});

describe('the closing', () => {
  const ways: Record<string, readonly [string, () => Promise<void>]> = {
    'the close button': [
      'close-button',
      async () => {
        await page.getByRole('button', { name: 'Close' }).click();
      },
    ],
    'the dim ground': [
      'outside',
      async () => {
        await userEvent.click(find('.nd-backdrop'), { position: { x: 100, y: 5 }, force: true });
      },
    ],
    Escape: [
      'escape',
      async () => {
        await userEvent.keyboard('{Escape}');
      },
    ],
    'a pull down': ['pull', () => pull(120)],
  };

  test.each(Object.entries(ways))('with %s, and the focus is back', async (_, [reason, act]) => {
    const change = vi.fn<Reasons>();
    const below = vi.fn<() => void>();
    await render(<Models change={change} />);
    document.body.addEventListener('click', below);
    onTestFinished(() => document.body.removeEventListener('click', below));
    await open();
    below.mockClear();
    await act();
    await expect.poll(sheet).toBeNull();
    expect(document.querySelector('.nd-backdrop')).toBeNull();
    expect(change.mock.lastCall?.[1].reason).toBe(reason);
    await expect.element(trigger).toHaveFocus();
    // A press on the ground does nothing in the page below.
    if (reason === 'outside') expect(below).not.toHaveBeenCalled();
  });

  test('a short pull or a press on the title closes nothing, and the application can refuse', async () => {
    const change = vi.fn<Reasons>();
    await render(<Models change={change} />);
    await open();
    await pull(40);
    await page.getByRole('heading', { name: 'Model' }).click();
    expect(sheet()).not.toBeNull();
    expect(change).toHaveBeenCalledOnce();
    change.mockImplementation((next, details) => {
      if (!next) details.cancel();
    });
    await pull(120);
    await page.getByRole('button', { name: 'Close' }).click();
    expect(sheet()).not.toBeNull();
    expect(box('.nd-menu-sheet').bottom).toBe(700);
  });

  test('an item closes it and runs, and the page below does not scroll', async () => {
    const first = vi.fn<() => void>();
    await render(<Models first={first} />);
    await open();
    const wheel = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 100 });
    find('.nd-backdrop').dispatchEvent(wheel);
    expect(wheel.defaultPrevented).toBe(true);
    await page.getByRole('menuitem', { name: 'First' }).click();
    expect(first).toHaveBeenCalledOnce();
    expect(sheet()).toBeNull();
    await expect.element(trigger).toHaveFocus();
  });

  test('Back closes the submenu first, and then the sheet', async () => {
    await render(
      <BackProvider always>
        <Models />
      </BackProvider>,
    );
    await open();
    await page.getByRole('menuitem', { name: 'Older models' }).click();
    await expect.element(page.getByRole('menu', { name: 'Older models' })).toBeVisible();
    await wait(150);
    history.back();
    await expect.element(menu).toBeVisible();
    await expect.element(page.getByRole('menu', { name: 'Older models' })).not.toBeInTheDocument();
    await wait(150);
    history.back();
    await expect.poll(sheet).toBeNull();
  });
});

/** Pulls the handle down with a finger. */
async function pull(way: number): Promise<void> {
  const handle = find('.nd-modal-handle');
  const { left, top } = handle.getBoundingClientRect();
  // A script cannot hold a pointer that does not exist.
  find('.nd-menu-sheet').setPointerCapture = () => undefined;
  const send = (type: string, y: number): void => {
    handle.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        isPrimary: true,
        pointerId: 7,
        pointerType: 'touch',
        clientX: left + 5,
        clientY: top + 3 + y,
      }),
    );
  };
  send('pointerdown', 0);
  for (const part of [0.3, 0.7, 1]) send('pointermove', way * part);
  send('pointerup', way);
  await wait(50);
}

describe('a submenu', () => {
  test('is a page of the same sheet, with a way back to the same place', async () => {
    await render(<Models />);
    await open();
    const row = page.getByRole('menuitem', { name: 'Older models' });
    row.element().scrollIntoView();
    const { scrollTop } = find('.nd-menu');
    expect(scrollTop).toBeGreaterThan(50);
    await row.click();
    const second = page.getByRole('menu', { name: 'Older models' });
    await expect.element(second).toBeVisible();
    await expect.element(menu).not.toBeInTheDocument();
    expect(document.querySelectorAll('.nd-menu-sheet, .nd-backdrop')).toHaveLength(2);
    expect(box('.nd-menu-sheet').bottom).toBe(700);
    const middle = (selector: string): number => (box(selector).top + box(selector).bottom) / 2;
    expect(middle('.nd-menu-back')).toBeCloseTo(middle('.nd-modal-close'), 0);
    expect(middle('.nd-menu-page .nd-modal-title')).toBeCloseTo(middle('.nd-modal-close'), 0);
    await expectNoFaults();
    await page.getByRole('menuitem', { name: 'Very old' }).click();
    await expect.element(page.getByRole('menuitem', { name: 'Oak' })).toBeVisible();
    await expect.element(second).not.toBeInTheDocument();
    await page.getByRole('button', { name: 'Back' }).click();
    await expect.element(second).toBeVisible();
    await page.getByRole('button', { name: 'Back' }).click();
    await expect.element(menu).toBeVisible();
    await expect.element(row).toHaveFocus();
    expect(find('.nd-menu').scrollTop).toBe(scrollTop);
  });

  test('its item closes the complete sheet, and so does the close button', async () => {
    const first = vi.fn<() => void>();
    await render(<Models first={first} />);
    await open();
    await page.getByRole('menuitem', { name: 'Older models' }).click();
    await page.getByRole('menuitem', { name: 'Atlas 1' }).click();
    expect(first).toHaveBeenCalledOnce();
    expect(sheet()).toBeNull();
    await expect.element(trigger).toHaveFocus();
    await open();
    await page.getByRole('menuitem', { name: 'Older models' }).click();
    await page.getByRole('button', { name: 'Close' }).click();
    expect(sheet()).toBeNull();
    await expect.element(trigger).toHaveFocus();
  });

  test('opens only with a press, so a pen over its row does not change the list below it', async () => {
    await render(<Models />);
    await open();
    const row = page.getByRole('menuitem', { name: 'Older models' });
    await row.hover();
    // In a normal menu, it opens after 100 ms.
    await wait(300);
    expect(document.querySelector('.nd-menu-page')).toBeNull();
    await row.click();
    expect(document.querySelector('.nd-menu-page')).not.toBeNull();
  });

  test('from right to left, the arrow and the button change their sides', async () => {
    document.documentElement.dir = 'rtl';
    await render(<Models />);
    await open();
    expect(box('.nd-modal-close').left).toBeLessThan(40);
    await page.getByRole('menuitem', { name: 'Older models' }).click();
    expect(box('.nd-menu-back').right).toBeGreaterThan(350);
    expect(getComputedStyle(find('.nd-menu-back > svg')).scale).toBe('-1 1');
    await expectNoFaults();
  });
});

function Rows(): ReactElement {
  const link = useMenu();
  const [last, setLast] = useState('');
  return (
    <>
      <Button {...link.button('laptop')}>More</Button>
      <SharedMenu menu={link} phone="sheet" title="Device">
        {(key) => <MenuItem onClick={() => setLast(key)}>Rename</MenuItem>}
      </SharedMenu>
      <ContextMenu phone="sheet" title="Area" trigger={<p>Place</p>}>
        <MenuItem>Copy</MenuItem>
      </ContextMenu>
      <output>{last}</output>
    </>
  );
}

describe('on a complete page, all is in a part that a screen reader can go to', () => {
  /** The rule needs a page, and the other tests show one part alone. */
  const complete = { region: { enabled: true } };
  const own = { open: true, onOpenChange: vi.fn<() => void>() };
  const sheets: Record<string, [ReactElement, (() => Promise<void>)?]> = {
    Menu: [<Models key="" />, open],
    SharedMenu: [<Rows key="" />, () => page.getByRole('button', { name: 'More' }).click()],
    ContextMenu: [<Rows key="" />, () => page.getByText('Place').click({ button: 'right' })],
    Dialog: [
      <Dialog key="" {...own} title="Model" description="One">
        Text
      </Dialog>,
    ],
    Drawer: [
      <Drawer key="" {...own} title="Model">
        Text
      </Drawer>,
    ],
    Reader: [
      <Reader key="" {...own} anchor={null} title="Model">
        Text
      </Reader>,
    ],
    ConfirmDialog: [
      <ConfirmDialog key="" {...own} title="Delete it?" confirmLabel="Delete" onConfirm={vi.fn()} />,
    ],
  };
  test.each(Object.entries(sheets))('%s', async (_, [part, show]) => {
    await render(<main>{part}</main>);
    await show?.();
    await expect.poll(() => document.querySelector('.nd-sheet')).not.toBeNull();
    await expectNoFaults(document.body, complete);
  });
});

test('the second line of an item has the complete width of the sheet', async () => {
  await render(
    <Menu phone="sheet" title="Model" trigger={<Button>Select a model</Button>}>
      <MenuItem detail="For long work with many files, and for a review of it">Atlas</MenuItem>
    </Menu>,
  );
  await open();
  const [detail, item] = [box('.nd-menu-detail'), box('.nd-menu-item')];
  // One line, and the text is longer than the 256 px that it has in a normal menu.
  expect(detail.height).toBeLessThan(22);
  expect(detail.width).toBeGreaterThan(item.width - 24);
});

test.each(['paper', 'transit'])('nothing lies on the foot of a long sheet: %s', async (name) => {
  setLook(name, 'light');
  await render(
    <Menu phone="sheet" title="Model" trigger={<Button>Select a model</Button>}>
      <MenuRadioGroup label="Large" options={[...models, ...others]} defaultValue="m0" />
      <MenuFoot>
        <StopTrack label="Effort" options={levels} defaultValue="low" />
      </MenuFoot>
    </Menu>,
  );
  await open();
  // There is more below, and without a foot a soft edge says it.
  await expect.poll(() => find('.nd-menu-body').hasAttribute('data-below')).toBe(true);
  expect(getComputedStyle(find('.nd-menu-body'), '::after').content).toBe('none');
  expect(box('.nd-menu-foot').bottom).toBeLessThanOrEqual(box('.nd-menu-sheet').bottom);
});

test('SharedMenu and ContextMenu can be a sheet too', async () => {
  await render(<Rows />);
  await page.getByRole('button', { name: 'More' }).click();
  await expect.element(page.getByRole('menu', { name: 'Device' })).toBeVisible();
  expect(sheet()).not.toBeNull();
  await page.getByRole('menuitem', { name: 'Rename' }).click();
  await expect.element(page.getByRole('status')).toHaveTextContent('laptop');
  await page.getByText('Place').click({ button: 'right' });
  await expect.element(page.getByRole('menu', { name: 'Area' })).toBeVisible();
  expect(box('.nd-menu-sheet').bottom).toBe(700);
});

test('over a dialog, both have a shade, and the one of the dialog does not change', async () => {
  await render(
    <Dialog defaultOpen title="Settings">
      <Models />
    </Dialog>,
  );
  await expect.element(page.getByRole('dialog')).toBeVisible();
  await open();
  const dim = [...document.querySelectorAll('.nd-backdrop')].filter(
    (ground) => getComputedStyle(ground).opacity === '1',
  );
  expect(dim).toHaveLength(2);
  await page.getByRole('button', { name: 'Close' }).last().click();
  await expect.poll(sheet).toBeNull();
  await expect.element(page.getByRole('dialog')).toBeVisible();
});

test.runIf(chromium)('with a real finger, each row has 44 px, and the safe area stays free', async () => {
  vi.restoreAllMocks();
  await finger(true);
  onTestFinished(async () => {
    await finger(false);
    await cdp().send('Emulation.setSafeAreaInsetsOverride', { insets: {} });
  });
  await cdp().send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: 34 } });
  await render(<Models />);
  await open();
  expect(sheet()).not.toBeNull();
  expect(small()).toEqual([]);
  expect(getComputedStyle(find('.nd-menu-sheet')).paddingBottom).toBe('34px');
});
