// A part that is hidden for a time and shows again, as in `Activity` of React: an application keeps its last pages this way.
import * as React from 'react';
import {
  lazy,
  StrictMode,
  Suspense,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render, type RenderResult } from 'vitest-browser-react';
import type { Late } from '../src/components/late.ts';
import type * as Code from '../src/components/menu-code.ts';
import type * as Open from '../src/components/menu-open.ts';
import {
  BackProvider,
  Button,
  ChoiceMenu,
  Combobox,
  ConfirmDialog,
  ContextMenu,
  Covered,
  Dialog,
  HoverCard,
  Menu,
  MenuItem,
  Popover,
  Reader,
  Rows,
  TextInput,
  Tooltip,
  TooltipProvider,
  Workspace,
  type RowItem,
} from '../src/index.ts';
import './rows.css';
import { setLook } from './setup.ts';

/** The code of an open menu. `hold` starts again without it, until it may come. */
const late = vi.hoisted(() => ({ hold: (): void => undefined, come: (): void => undefined }));
vi.mock('../src/components/menu-code.ts', async (): Promise<typeof Code> => {
  const { late: make } = await import('../src/components/late.ts');
  let now: Late<typeof Open> = make(() => import('../src/components/menu-open.ts'));
  late.hold = () => {
    now = make(async () => {
      await new Promise<void>((done) => {
        late.come = done;
      });
      return import('../src/components/menu-open.ts');
    });
  };
  return {
    menuCode: {
      use: (wanted) => now.use(wanted),
      useLost: () => now.useLost(),
      isLost: () => now.isLost(),
      now: () => now.now(),
      load: async () => now.load(),
    },
  };
});

const { Activity }: Partial<typeof React> = { ...React };
const nothing = (): void => undefined;
const pictures = async (count: number): Promise<void> => {
  for (let at = 0; at < count; at += 1) await new Promise(requestAnimationFrame);
};

function Kept({ hidden = false, children }: { hidden?: boolean; children: ReactNode }): ReactElement {
  if (!Activity) throw new Error('No Activity');
  return (
    <StrictMode>
      <Activity mode={hidden ? 'hidden' : 'visible'}>{children}</Activity>
      <button type="button">Beside</button>
    </StrictMode>
  );
}
const away = async (screen: RenderResult, part: ReactElement): Promise<void> => {
  await screen.rerender(<Kept hidden>{part}</Kept>);
  await pictures(3);
};
const back = async (screen: RenderResult, part: ReactElement): Promise<void> => {
  await screen.rerender(<Kept>{part}</Kept>);
  await pictures(3);
};
const tips = (): number => document.querySelectorAll('[role="tooltip"], .nd-tooltip').length;
const beside = (): HTMLElement => {
  const found = [...document.querySelectorAll('button')].find(({ textContent }) => textContent === 'Beside');
  if (!found) throw new Error('No button');
  return found;
};
const popups = (): string[] =>
  [...document.querySelectorAll<HTMLElement>('[data-nd-popup]')]
    .filter((popup) => popup.checkVisibility())
    .map((popup) => popup.dataset['ndPopup'] ?? '');

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1300, 700);
});
afterEach(() => vi.restoreAllMocks());

const change = vi.fn();
const words = (): ReactElement => <Button>Inside</Button>;
const choices = [
  { value: 'a', label: 'First' },
  { value: 'b', label: 'Second' },
];
const open = <Button>Open</Button>;
/** With the state in the application */
function OwnReader(): ReactElement {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open</Button>
      <Reader
        open={isOpen}
        anchor={null}
        title="Facts"
        onOpenChange={(next, details) => {
          change(next, details);
          setOpen(next);
        }}
      >
        {words()}
      </Reader>
    </>
  );
}
/** Each part that opens above the page, and what opens it */
const parts: [string, ReactElement, 'press' | 'right' | 'point'][] = [
  [
    'Menu',
    <Menu key="part" trigger={open} onOpenChange={change}>
      <MenuItem>Copy</MenuItem>
    </Menu>,
    'press',
  ],
  [
    'ContextMenu',
    <ContextMenu key="part" trigger={<Button>Open</Button>} onOpenChange={change}>
      <MenuItem>Copy</MenuItem>
    </ContextMenu>,
    'right',
  ],
  [
    'ChoiceMenu',
    <ChoiceMenu
      key="part"
      label="Model"
      searchLabel="Search"
      trigger={open}
      groups={[{ options: choices }]}
      value="a"
      onValueChange={nothing}
      onOpenChange={change}
    />,
    'press',
  ],
  [
    'Popover',
    <Popover key="part" title="Facts" trigger={open} onOpenChange={change}>
      {words()}
    </Popover>,
    'press',
  ],
  [
    'Dialog',
    <Dialog key="part" title="Facts" trigger={open} onOpenChange={change}>
      {words()}
    </Dialog>,
    'press',
  ],
  [
    'Dialog that stays in the page',
    <Dialog key="part" header={false} aria-label="Facts" trigger={open} keepMounted onOpenChange={change}>
      {(close) => close}
    </Dialog>,
    'press',
  ],
  ['Reader', <OwnReader key="part" />, 'press'],
  [
    'ConfirmDialog',
    <ConfirmDialog
      key="part"
      title="Stop it?"
      confirmLabel="Stop"
      trigger={open}
      onConfirm={nothing}
      onOpenChange={change}
    />,
    'press',
  ],
  [
    'HoverCard',
    <HoverCard key="part" href="#open" preview="Facts" onOpenChange={change}>
      Open
    </HoverCard>,
    'point',
  ],
  ['Combobox', <Combobox key="part" aria-label="Open" options={choices} onOpenChange={change} />, 'press'],
];

describe.skipIf(!Activity)('a part that was hidden and shows again', () => {
  beforeEach(() => change.mockClear());

  test.each([
    ['a press', false, 'hidden'],
    ['a press', false, 'back'],
    ['the application', true, 'hidden'],
    ['the application', true, 'back'],
  ])('a menu of %s that waits for its code (open: %s) stays closed: %s', async (_, isOpen, when) => {
    late.hold();
    const part = (
      <Menu defaultOpen={isOpen} trigger={open} onOpenChange={change}>
        <MenuItem>Copy</MenuItem>
      </Menu>
    );
    const screen = await render(<Kept>{part}</Kept>);
    if (!isOpen) await page.getByRole('button', { name: 'Open' }).click();
    await away(screen, part);
    if (when === 'hidden') late.come();
    await pictures(3);
    await back(screen, part);
    late.come();
    await pictures(6);
    expect(popups()).toEqual([]);
    expect(document.querySelector('[aria-busy], [aria-expanded="true"]')).toBeNull();
    expect(change.mock.calls.map(([next, { reason }]) => [next, reason])).toEqual(
      isOpen ? [[false, 'hidden']] : [],
    );
    // The next press is a new one.
    await page.getByRole('button', { name: 'Open' }).click();
    await expect.poll(popups).toHaveLength(1);
  });

  test.each(parts)('%s closes when it is hidden, and takes no focus', async (_, part, by) => {
    const screen = await render(<Kept>{part}</Kept>);
    const control = page.getByRole(
      part.type === Combobox ? 'combobox' : part.type === HoverCard ? 'link' : 'button',
      { name: 'Open' },
    );
    const go = (): Promise<void> =>
      by === 'point' ? control.hover() : control.click(by === 'right' ? { button: 'right' } : undefined);
    await go();
    await expect.poll(popups).toHaveLength(1);
    change.mockClear();
    await screen.rerender(<Kept hidden>{part}</Kept>);
    beside().focus();
    await pictures(3);
    expect(popups()).toEqual([]);
    expect(change).toHaveBeenCalledExactlyOnceWith(false, expect.objectContaining({ reason: 'hidden' }));
    expect(document.activeElement).toBe(beside());
    // No picture has it, also not the first one.
    const seen: string[] = [];
    const watch = new MutationObserver(() => seen.push(...popups()));
    watch.observe(document.body, { subtree: true, childList: true, attributes: true });
    await screen.rerender(<Kept>{part}</Kept>);
    seen.push(...popups());
    await pictures(3);
    watch.disconnect();
    expect(seen).toEqual([]);
    expect(change).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(beside());
    // It opens again as always.
    await userEvent.unhover(control);
    await go();
    await expect.poll(popups).toHaveLength(1);
    await userEvent.keyboard('{Escape}');
    await expect.poll(popups).toEqual([]);
  });

  test('a tooltip is gone too', async () => {
    const part = <Tooltip text="Facts">{open}</Tooltip>;
    const screen = await render(<Kept>{part}</Kept>);
    await page.getByRole('button', { name: 'Open' }).hover();
    await expect.poll(tips).toBeGreaterThan(0);
    await away(screen, part);
    await page.getByRole('button', { name: 'Beside' }).hover();
    await back(screen, part);
    expect(tips()).toBe(0);
  });

  test('a controlled part is open again only if the application says so', async () => {
    const part = (isOpen: boolean): ReactElement => (
      <Dialog open={isOpen} onOpenChange={change} title="Facts">
        {words()}
      </Dialog>
    );
    const screen = await render(<Kept>{part(true)}</Kept>);
    await expect.poll(popups).toEqual(['dialog']);
    await away(screen, part(true));
    expect(change).toHaveBeenCalledExactlyOnceWith(false, expect.objectContaining({ reason: 'hidden' }));
    await back(screen, part(false));
    expect(popups()).toEqual([]);
    await away(screen, part(false));
    await back(screen, part(true));
    expect(popups()).toEqual(['dialog']);
    expect(change).toHaveBeenCalledOnce();
  });

  test.each([
    ['popover', true],
    ['popover', undefined],
    ['dialog', undefined],
  ])('a %s with words that are not saved stays open (the application says it: %s)', async (kind, says) => {
    const Part = kind === 'dialog' ? Dialog : Popover;
    const note = (
      <Part title="Note" trigger={open} unsaved={says}>
        <TextInput aria-label="Words" />
      </Part>
    );
    const screen = await render(<Kept>{note}</Kept>);
    await page.getByRole('button', { name: 'Open' }).click();
    await page.getByRole('textbox').fill('My words');
    await away(screen, note);
    beside().focus();
    await back(screen, note);
    await expect.element(page.getByRole('textbox')).toHaveValue('My words');
    expect(popups()).toEqual([kind]);
    // Only a window needs the focus, because the page behind it waits.
    expect(document.activeElement === beside()).toBe(kind === 'popover');
  });

  test('a part that goes away says nothing', async () => {
    const screen = await render(<Kept>{parts[4]?.[1]}</Kept>);
    await page.getByRole('button', { name: 'Open' }).click();
    await expect.poll(popups).toEqual(['dialog']);
    change.mockClear();
    await screen.rerender(<Kept>Words</Kept>);
    await pictures(3);
    expect(change).not.toHaveBeenCalled();
  });

  test('writes nothing around an inner workspace, and takes no closed part in and out of use', async () => {
    const inner = (
      <Workspace
        panel={{ id: 'facts', label: 'Details', open: false, onOpenChange: nothing, content: 'Facts' }}
        sidebar={{ label: 'Parts', open: false, onOpenChange: nothing, content: 'Parts' }}
      >
        Words
      </Workspace>
    );
    const around = (hidden: boolean): ReactElement => (
      <Workspace>
        <Kept hidden={hidden}>{inner}</Kept>
      </Workspace>
    );
    const screen = await render(around(false));
    await pictures(3);
    const off = document.querySelectorAll('[inert]').length;
    expect(off).toBeGreaterThan(0);
    const writes: string[] = [];
    const observer = new MutationObserver((all) => {
      for (const { attributeName, target } of all)
        if (target instanceof Element) writes.push(`${target.className} ${attributeName ?? ''}`);
    });
    observer.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ['inert', 'data-nested', 'class'],
    });
    await screen.rerender(around(true));
    await pictures(3);
    await screen.rerender(around(false));
    await pictures(3);
    expect(writes).toEqual([]);
    expect(document.querySelectorAll('[inert]')).toHaveLength(off);
    observer.disconnect();
  });
});

const rows = (count: number): RowItem[] =>
  Array.from({ length: count }, (_, at) => ({ id: `r${String(at)}`, title: `Row ${String(at)}` }));
const isSeen = (id: string): boolean => {
  const row = document.querySelector(`[data-key="${id}"]`)?.getBoundingClientRect();
  const view = document.querySelector('.nd-items')?.getBoundingClientRect();
  return row !== undefined && view !== undefined && row.top >= view.top && row.bottom <= view.bottom;
};

const List = ({ current, count = 300 }: { current: string | undefined; count?: number }): ReactElement => (
  <div className="rows-box">
    <Rows followCurrent label="Rows" rows={rows(count)} current={current} onOpen={nothing} />
  </div>
);

/** A page that the application keeps behind a different one with its own CSS. React ends no effect. */
function Behind({ value, children }: { value: boolean; children: ReactNode }): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (box.current) box.current.style.contentVisibility = value ? 'hidden' : '';
  }, [value]);
  return (
    <StrictMode>
      <Covered value={value}>
        <div ref={box}>{children}</div>
      </Covered>
      <button type="button">Beside</button>
    </StrictMode>
  );
}

const entry = (): boolean => history.state instanceof Object && 'ndPopups' in history.state;
const withBack = (value: boolean): ReactElement => (
  <BackProvider always>
    <Behind value={value}>{parts[4]?.[1]}</Behind>
  </BackProvider>
);
const tip = (delay: number): ReactElement => (
  <TooltipProvider delay={delay}>
    <Tooltip text="Facts">{open}</Tooltip>
  </TooltipProvider>
);

describe('a page that the application covers', () => {
  beforeEach(() => change.mockClear());

  test.each(parts)('%s closes at once, and takes no focus', async (_, part, by) => {
    const screen = await render(<Behind value={false}>{part}</Behind>);
    const control = page.getByRole(
      part.type === Combobox ? 'combobox' : part.type === HoverCard ? 'link' : 'button',
      { name: 'Open' },
    );
    const go = (): Promise<void> =>
      by === 'point' ? control.hover() : control.click(by === 'right' ? { button: 'right' } : undefined);
    await go();
    await expect.poll(popups).toHaveLength(1);
    change.mockClear();
    await screen.rerender(<Behind value>{part}</Behind>);
    await pictures(3);
    expect(popups()).toEqual([]);
    expect(change).toHaveBeenCalledExactlyOnceWith(false, expect.objectContaining({ reason: 'hidden' }));
    expect(document.activeElement).toBe(document.body);
    beside().focus();
    // The return changes nothing in the page, except the attribute of the application.
    const seen: string[] = [];
    const watch = new MutationObserver((list) =>
      seen.push(...list.map(({ attributeName }) => attributeName ?? '')),
    );
    watch.observe(document.body, { subtree: true, childList: true, attributes: true });
    await screen.rerender(<Behind value={false}>{part}</Behind>);
    await pictures(3);
    watch.disconnect();
    expect(seen).toEqual(['style']);
    expect(change).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(beside());
    // The next closing gives the focus back as always.
    await userEvent.unhover(control);
    await go();
    await expect.poll(popups).toHaveLength(1);
    await userEvent.keyboard('{Escape}');
    await expect.poll(popups).toEqual([]);
    if (by === 'press') await expect.element(control).toHaveFocus();
  });

  test('a tooltip closes, and one that waits does not come', async () => {
    const screen = await render(<Behind value={false}>{tip(0)}</Behind>);
    const control = page.getByRole('button', { name: 'Open' });
    await control.hover();
    await expect.poll(tips).toBeGreaterThan(0);
    await screen.rerender(<Behind value>{tip(0)}</Behind>);
    expect(tips()).toBe(0);
    await page.getByRole('button', { name: 'Beside' }).hover();
    await screen.rerender(<Behind value={false}>{tip(400)}</Behind>);
    await new Promise((done) => setTimeout(done, 400));
    await control.hover();
    await screen.rerender(<Behind value>{tip(400)}</Behind>);
    await new Promise((done) => setTimeout(done, 600));
    expect(tips()).toBe(0);
  });

  test('a part in a part closes too, and a window with words that are not saved stays', async () => {
    const note = (
      <Covered value={false}>
        <Popover title="Note" trigger={<Button>Note</Button>} unsaved>
          <TextInput aria-label="Words" />
        </Popover>
        {parts[3]?.[1]}
      </Covered>
    );
    const screen = await render(<Behind value={false}>{note}</Behind>);
    await page.getByRole('button', { name: 'Open' }).click();
    await expect.poll(popups).toEqual(['popover']);
    await screen.rerender(<Behind value>{note}</Behind>);
    expect(popups()).toEqual([]);
    await screen.rerender(<Behind value={false}>{note}</Behind>);
    await page.getByRole('button', { name: 'Note' }).click();
    await page.getByRole('textbox').fill('My words');
    await screen.rerender(<Behind value>{note}</Behind>);
    await pictures(3);
    expect(popups()).toEqual(['popover']);
    await expect.element(page.getByRole('textbox')).toHaveValue('My words');
  });

  test('its entry leaves the history', async () => {
    const screen = await render(withBack(false));
    await page.getByRole('button', { name: 'Open' }).click();
    await expect.poll(entry).toBe(true);
    await screen.rerender(withBack(true));
    await expect.poll(entry).toBe(false);
    expect(popups()).toEqual([]);
  });
});

test('a window that waits for its content stays open', async () => {
  let ready: (() => void) | undefined;
  const code = new Promise<{ default: () => ReactElement }>((done) => {
    ready = () => done({ default: () => <p>Loaded words</p> });
  });
  const Late = lazy(() => code);
  change.mockClear();
  await render(
    <StrictMode>
      <Suspense fallback={<p>Loads</p>}>
        <Dialog title="Facts" trigger={<Button>Open</Button>} onOpenChange={change}>
          <Late />
        </Dialog>
      </Suspense>
    </StrictMode>,
  );
  await page.getByRole('button', { name: 'Open' }).click();
  await expect.element(page.getByText('Loads')).toBeVisible();
  await pictures(4);
  ready?.();
  await expect.element(page.getByText('Loaded words')).toBeVisible();
  expect(change.mock.calls.filter(([, { reason }]) => reason === 'hidden')).toEqual([]);
});

describe('a list that follows its current row', () => {
  test('shows it in the first picture, and again only when it changes', async () => {
    const screen = await render(<List current="r200" />);
    expect(isSeen('r200')).toBe(true);
    await screen.rerender(<List current="r20" />);
    expect(isSeen('r20')).toBe(true);
    // The person goes away from it.
    document.querySelector('.nd-items')?.scrollTo(0, 5000);
    await pictures(4);
    await screen.rerender(<List current="r20" count={301} />);
    await pictures(4);
    expect(isSeen('r20')).toBe(false);
    // A row that is not there yet
    await screen.rerender(<List current="r400" />);
    await screen.rerender(<List current="r400" count={420} />);
    expect(isSeen('r400')).toBe(true);
    // A row in view stays where it is.
    const place = document.querySelector('.nd-items')?.scrollTop;
    await screen.rerender(<List current="r401" count={420} />);
    await pictures(2);
    expect(document.querySelector('.nd-items')?.scrollTop).toBe(place);
  });
});
