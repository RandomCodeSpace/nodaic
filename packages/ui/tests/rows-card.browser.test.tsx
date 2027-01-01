import { createRef, useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cdp, page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  IconButton,
  Menu,
  MenuItem,
  MoreIcon,
  PinIcon,
  Rows,
  TooltipProvider,
  type RowItem,
  type RowsControl,
  type RowsProps,
  type RowSection,
} from '../src/index.ts';
import { finger } from './finger.ts';
import './rows-card.css';
import { expectNoFaults, expectNoFaultsInAnyLook, setLook } from './setup.ts';

const nothing = (): void => undefined;
const menu = (
  <Menu
    trigger={
      <IconButton size="small" label="Group Release">
        <MoreIcon />
      </IconButton>
    }
  >
    <MenuItem onClick={nothing}>Edit</MenuItem>
  </Menu>
);
const failed = { tone: 'danger', label: 'Failed', text: 'Two of 80 tests failed' } as const;
const members: RowItem[] = [
  { id: 'a', title: 'Build', point: { tone: 'neutral', label: 'Done' }, end: '4m' },
  { id: 'b', title: 'Test', point: { tone: 'danger', label: 'gateway' }, state: failed, end: '2h' },
  { id: 'c', title: 'Publish', tile: { text: 'P' } },
];
const group = (more: Partial<RowSection> = {}): RowSection => ({
  id: 'g',
  title: 'Release',
  look: 'card',
  folds: true,
  icon: <PinIcon />,
  count: '1 needs you',
  countTone: 'attention',
  rows: members,
  ...more,
});

/** A card with rows of its own, for a long list. */
const copyOf = (at: number): RowSection =>
  group({
    id: `g${String(at)}`,
    rows: members.map((row) => Object.assign({}, row, { id: `${row.id}${String(at)}` })),
  });

type Form = 'list' | 'wide' | 'phone';
const list = (
  sections: readonly RowSection[],
  form: Form = 'list',
  more: Partial<Pick<RowsProps, 'current' | 'actions' | 'tipOf' | 'cards'>> = {},
): ReactElement => (
  <div className="rows-card" data-form={form}>
    <Rows
      label="Threads"
      sections={sections}
      onOpen={nothing}
      wide={form === 'list' ? undefined : 320}
      buttonsOf={(id) => (id === 'b' ? [{ value: 'again', label: 'Try again' }] : undefined)}
      {...more}
    />
  </div>
);

const press = (id: string): HTMLElement => {
  const found = document.querySelector<HTMLElement>(`[data-key="${id}"]`);
  if (!found) throw new Error(`No ${id}`);
  return found;
};
const li = (id: string): HTMLElement => press(id).closest('li') ?? document.body;
const boxOf = (selector: string, root: Element = document.body): DOMRect => {
  const found = root.querySelector(selector);
  if (!found) throw new Error(`No ${selector}`);
  return found.getBoundingClientRect();
};
const heights = (): number[] =>
  [...document.querySelectorAll('.nd-items-inner > li')].map((one) => one.getBoundingClientRect().height);
const away = (): Promise<void> => userEvent.hover(document.documentElement, { position: { x: 5, y: 690 } });
const active = (): string | undefined =>
  document.activeElement instanceof HTMLElement ? document.activeElement.dataset['key'] : undefined;

/** What the sign of a card shows. */
const seen = (): string =>
  [...document.querySelectorAll('.nd-items-sign > *')]
    .filter((one) => getComputedStyle(one).visibility === 'visible')
    .map((one) => (one.matches('.nd-items-arrow') ? 'arrow' : 'icon'))
    .join(' ');

/** What the Tab key comes to. */
const stops = (): string[] =>
  [...document.querySelectorAll<HTMLElement>('.nd-items button')]
    .filter(({ tabIndex }) => tabIndex === 0)
    .map((one) => one.dataset['key'] ?? one.getAttribute('aria-label') ?? '');

/** It draws a different button after a press. */
function Late(): ReactElement {
  const [asked, setAsked] = useState(false);
  return asked ? (
    <IconButton label="Open">…</IconButton>
  ) : (
    <IconButton key="first" label="Load" onClick={() => setAsked(true)}>
      …
    </IconButton>
  );
}

const over = (id: string, x: number): Promise<void> => userEvent.hover(press(id), { position: { x, y: 45 } });

const wait = (time: number): Promise<void> => new Promise((done) => void setTimeout(done, time));

const rowOf = (id: string): RowItem => ({ id, title: id.toUpperCase() });

const order = (): string =>
  [...document.querySelectorAll<HTMLElement>('.nd-items-press')]
    .map(({ dataset }) => dataset['key'])
    .join('');

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1320, 700);
  await away();
});
afterEach(() => document.documentElement.removeAttribute('dir'));

describe('a section as one card', () => {
  test.each(['paper', 'transit'])('has the heights that the list expects, in %s', async (look) => {
    setLook(look, 'light');
    await render(list(Array.from({ length: 200 }, (_, at) => copyOf(at))));
    expect(heights().slice(0, 4)).toEqual([42, 36, 52, 36]);
    // Most of them are only a guess.
    await expect.poll(() => document.querySelector('.nd-items')?.scrollHeight).toBe(200 * 174 + 14);
  });

  test.runIf(server.browser === 'chromium')('has room for a finger, and the list knows it', async () => {
    await finger(true);
    try {
      await render(list(Array.from({ length: 100 }, (_, at) => copyOf(at))));
      expect(heights().slice(0, 4)).toEqual([44, 44, 52, 44]);
      await expect.poll(() => document.querySelector('.nd-items')?.scrollHeight).toBe(100 * 192 + 14);
    } finally {
      await finger(false);
    }
  });

  test('cuts a long title, and the count keeps its place and its color', async () => {
    await render(list([group({ title: 'A name that is much too long for the title of a card' })]));
    const title = document.querySelector('.nd-items-label');
    expect(title && title.scrollWidth > title.clientWidth).toBe(true);
    expect(title && getComputedStyle(title).textOverflow).toBe('ellipsis');
    const count = document.querySelector('.nd-items-count');
    expect(boxOf('.nd-items-count').right).toBeLessThan(boxOf('.nd-items-title').right);
    const plain = getComputedStyle(press('a').querySelector('.nd-items-end') ?? document.body).color;
    expect(count && getComputedStyle(count).color).not.toBe(plain);
  });

  test('a count has its tone in each look of a section', async () => {
    const sections = ([undefined, 'tray', 'card'] as const).map((look, at) =>
      group({
        id: `g${String(at)}`,
        look,
        rows: [{ id: `r${String(at)}`, title: 'R' }],
      }),
    );
    await render(list(sections));
    const colors = [...document.querySelectorAll('.nd-items-count')].map(
      (one) => getComputedStyle(one).color,
    );
    expect(colors).toHaveLength(3);
    expect(new Set(colors).size).toBe(1);
    await expectNoFaultsInAnyLook();
  });

  test('its icon becomes the arrow under the pointer and with the focus', async () => {
    await render(list([group()]));
    expect(seen()).toBe('icon');
    await userEvent.hover(press(' g'));
    expect(seen()).toBe('arrow');
    await away();
    expect(seen()).toBe('icon');
    await userEvent.tab();
    expect(active()).toBe(' g');
    expect(seen()).toBe('arrow');
  });

  test('a row with a point shows no second one, and says it one time', async () => {
    await render(list([group(), { id: 'x', title: '', rows: [{ ...members[1], id: 'd', title: 'Other' }] }]));
    for (const id of ['b', 'd']) {
      const state = press(id).querySelector('.nd-items-state');
      expect(state && getComputedStyle(state, '::before').content, id).toMatch(/^(?:none|normal)$/);
      // The second line begins below the title.
      expect(boxOf('.nd-items-state', press(id)).left).toBe(boxOf('.nd-items-name', press(id)).left);
      expect(boxOf('.nd-items-point', press(id)).right).toBeLessThanOrEqual(
        boxOf('.nd-items-name', press(id)).left,
      );
    }
    await expect.element(page.getByRole('button', { name: /^Build Done 4m$/ })).toBeVisible();
    await expect
      .element(page.getByRole('button', { name: /^Test Failed, Two of 80 tests failed, gateway 2h$/ }))
      .toBeVisible();
    // All others stand in the column of the tiles.
    expect(boxOf('.nd-items-name', press('d')).left).toBe(boxOf('.nd-items-name', press('c')).left);
  });

  test('without room, the buttons stand below the words, also in a card', async () => {
    const wide = { lines: [[{ text: 'Two of 80 tests failed', tone: 'danger' }]] } as const;
    const rows = members.map((row) => (row.id === 'b' ? Object.assign({}, row, { wide }) : row));
    await render(list([group({ rows, action: menu })], 'phone'));
    const line = press('b').querySelector('.nd-items-line');
    expect(line && getComputedStyle(line, '::before').content).toMatch(/^(?:none|normal)$/);
    const button = boxOf('.nd-items-slot .nd-button', li('b'));
    expect(button.left).toBe(boxOf('.nd-items-name', press('b')).left);
    expect(button.top).toBeGreaterThanOrEqual(line?.getBoundingClientRect().bottom ?? Infinity);
    expect(button.bottom).toBeLessThan(li('b').getBoundingClientRect().bottom);
    expect(document.querySelector('.nd-items')?.scrollWidth).toBeLessThanOrEqual(390);
    await expectNoFaultsInAnyLook();
  });

  test.each(['ltr', 'rtl'])('over the page, only its narrow part is a card, %s', async (dir) => {
    document.documentElement.setAttribute('dir', dir);
    await render(list([group({ action: menu })], 'wide'));
    const inner = document.querySelector('.nd-items-inner') ?? document.body;
    const own = Number.parseFloat(getComputedStyle(inner, '::after').width);
    expect(own).toBeLessThanOrEqual(304);
    expect(own).toBeGreaterThan(280);
    const button = page.getByRole('button', { name: 'Group Release' }).element().getBoundingClientRect();
    const card = inner.getBoundingClientRect();
    const inside = dir === 'ltr' ? button.right - card.left : card.right - button.left;
    expect(inside).toBeLessThan(own);
    // The ground of the card does not cover its title.
    const { left, top, height } = boxOf('.nd-items-label');
    expect(press(' g').contains(document.elementFromPoint(left + 5, top + height / 2))).toBe(true);
    await expectNoFaultsInAnyLook();
  });
});

test('a row that leaves a card keeps its height and its line', async () => {
  const control = createRef<RowsControl>();
  const without = (...gone: string[]): ReactElement => (
    <div className="rows-card">
      <Rows
        label="Threads"
        control={control}
        sections={[group({ rows: members.filter(({ id }) => !gone.includes(id)) })]}
        onOpen={nothing}
      />
    </div>
  );
  const { rerender } = await render(without());
  const gone: string[] = [];
  for (const [id, title] of [
    ['a', 'Build'],
    ['b', 'Test'],
  ] as const) {
    control.current?.leave(id, { text: 'Settled', onUndo: nothing });
    gone.push(id);
    await rerender(without(...gone));
    await expect.element(page.getByRole('button', { name: `Undo: ${title}, Settled` })).toBeVisible();
  }
  expect(heights()).toEqual([42, 36, 52, 36]);
  await expectNoFaultsInAnyLook();
});

describe('the button of an application in a title', () => {
  test.each(['card', 'tray', undefined] as const)(
    'closes nothing and moves nothing, look: %s',
    async (look) => {
      const onKeyDown = vi.fn();
      await render(
        <div className="rows-card">
          <Rows
            label="Threads"
            sections={[group({ look, action: <IconButton label="Edit">…</IconButton> })]}
            onOpen={nothing}
            onKeyDown={onKeyDown}
          />
        </div>,
      );
      const title = press(' g');
      const button = page.getByRole('button', { name: 'Edit' });
      await expect.element(page.getByRole('button', { name: /^Release ?1 needs you$/ })).toBeVisible();
      expect(title.contains(button.element())).toBe(false);
      await userEvent.click(button);
      await userEvent.dblClick(button);
      await userEvent.keyboard('{ArrowLeft}{ArrowDown}{Home}{End}t{Enter} ');
      expect(onKeyDown).toHaveBeenCalled();
      expect(document.activeElement).toBe(button.element());
      expect(title.getAttribute('aria-expanded')).toBe('true');
      expect(press('a')).toBeTruthy();
      await expectNoFaults();
      await userEvent.click(title);
      expect(title.getAttribute('aria-expanded')).toBe('false');
    },
  );

  test('is a stop of the Tab key only together with its title', async () => {
    const second = group({ id: 'h', title: 'Other', rows: [{ id: 'z', title: 'Z' }], action: menu });
    await render(list([group({ action: menu }), second]));
    expect(stops()).toEqual([' g', 'Group Release']);
    await userEvent.tab();
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'Group Release' }).first()).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByRole('menuitem', { name: 'Edit' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('button', { name: 'Group Release' }).first()).toHaveFocus();
    expect(press(' g').getAttribute('aria-expanded')).toBe('true');
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}{ArrowDown}');
    expect(active()).toBe('a');
    expect(stops()).toEqual(['a']);
    // A press on a button makes its title the stop.
    await userEvent.click(page.getByRole('button', { name: 'Group Release' }).last());
    await userEvent.keyboard('{Escape}');
    await expect.poll(stops).toEqual([' h', 'Group Release']);
  });

  test('that the application draws again by itself is no stop more', async () => {
    await render(
      list([{ id: 'x', title: '', rows: [{ id: 'y', title: 'Y' }] }, group({ action: <Late /> })]),
    );
    press('y').focus();
    page
      .getByRole('button', { name: 'Load' })
      .element()
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await expect.element(page.getByRole('button', { name: 'Open' })).toBeVisible();
    await expect.poll(stops).toEqual(['y']);
  });

  test('in a title that does not close, Tab comes to it from the rows of its section', async () => {
    await render(
      list([{ id: 'x', title: '', rows: [{ id: 'y', title: 'Y' }] }, group({ folds: false, action: menu })]),
    );
    expect(stops()).toEqual(['y']);
    press('a').focus();
    await expect.poll(stops).toEqual(['Group Release', 'a']);
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    await expect.element(page.getByRole('button', { name: 'Group Release' })).toHaveFocus();
  });
});

/** The two shapes of the mark of a row: their place in the row, and if they have a ground. */
const shapes = (id: string): { from: number; to: number; filled: boolean; round: boolean }[] => {
  const row = li(id);
  return ['::before', '::after'].map((name) => {
    const { left, width, height, content, backgroundColor, borderStartStartRadius } = getComputedStyle(
      row,
      name,
    );
    const from = Number.parseFloat(left);
    return {
      from,
      to: from + Number.parseFloat(width),
      filled: content !== 'none' && Number.parseFloat(height) > 20 && backgroundColor !== 'rgba(0, 0, 0, 0)',
      round: Number.parseFloat(borderStartStartRadius) > 0,
    };
  });
};
const groundOf = (id: string): string => getComputedStyle(li(id)).backgroundColor;

const expectTwo = (id: string): void => {
  const [first, second] = shapes(id);
  expect([first?.filled, second?.filled, second?.round], id).toEqual([true, true, true]);
  expect(groundOf(id)).toBe('rgba(0, 0, 0, 0)');
  expect(first?.to).toBeLessThanOrEqual(304);
  // The second one begins over the page, which starts 320 px after the edge of the list.
  expect(second?.from).toBeGreaterThan(311);
};

describe('the mark of a row that goes on over the page', () => {
  const plain: RowSection = {
    id: 'all',
    title: '',
    rows: [
      { id: 'x', title: 'X', detail: 'gateway', wide: { lines: ['Words'] } },
      { id: 'y', title: 'Y', detail: 'gateway', wide: { lines: ['Words'] } },
      { id: 'z', title: 'Z', rows: [{ id: 'w', title: 'W' }] },
    ],
  };
  const edit = { value: 'edit', label: 'Edit' };

  test('has two shapes: under the pointer, with its menu open, and for the current row', async () => {
    await render(list([plain, group()], 'wide', { current: 'y', cards: true, actions: () => [edit] }));
    expect(shapes('x').map(({ filled }) => filled)).toEqual([false, false]);
    expectTwo('y');
    expect(shapes('y')[0]?.round).toBe(true);
    // The first row, one after the current one, one in a card, and two in a section that is a card
    for (const id of ['x', 'z', 'w', 'a', 'b']) {
      await userEvent.hover(press(id), { position: { x: 100, y: 15 } });
      expectTwo(id);
    }
    await userEvent.click(press('x'), { button: 'right', position: { x: 100, y: 15 } });
    await expect.element(page.getByRole('menuitem', { name: 'Edit' })).toBeVisible();
    await expect.poll(() => li('x').hasAttribute('data-nd-area-open')).toBe(true);
    expectTwo('x');
    await userEvent.keyboard('{Escape}');
  });

  test('has one shape without the part over the page', async () => {
    await render(list([plain, group()], 'phone', { current: 'y' }));
    expect(groundOf('y')).not.toBe('rgba(0, 0, 0, 0)');
    expect(shapes('y')[1]?.filled).toBe(false);
  });

  test.runIf(server.browser === 'chromium')('with forced colors, the current row keeps its bar', async () => {
    setLook('transit', 'light');
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    try {
      await render(list([plain, group()], 'wide', { current: 'b' }));
      const bar = getComputedStyle(li('b'), '::before');
      expect(bar.width).toBe('3px');
      expect(bar.forcedColorAdjust).toBe('none');
      expect(bar.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
      // The lines of the card are lines and not shadows.
      expect(getComputedStyle(li('a'), '::before').borderTopWidth).toBe('1px');
    } finally {
      await cdp().send('Emulation.setEmulatedMedia', { features: [] });
    }
  });
});

describe('the facts of a row that goes on over the page', () => {
  const rows = ['x', 'y'].map((id) => ({
    id,
    title: id.toUpperCase(),
    detail: 'gateway',
    wide: { lines: [`Words of ${id}`] as const },
  }));
  const tip = page.getByRole('tooltip');
  const facts = (form: Form): ReactElement => (
    <TooltipProvider delay={50}>
      {list([{ id: 'all', title: '', rows }], form, { tipOf: (id) => <b>Facts of {id}</b> })}
    </TooltipProvider>
  );

  test.each(['ltr', 'rtl'])('come only over its part in the list, %s', async (dir) => {
    document.documentElement.setAttribute('dir', dir);
    await render(facts('wide'));
    const { width } = press('x').getBoundingClientRect();
    const at = (x: number): number => (dir === 'ltr' ? x : width - x);
    await over('x', at(700));
    await wait(300);
    await expect.element(tip).not.toBeInTheDocument();
    // In the same press, the browser tells only the move.
    await over('x', at(200));
    await expect.element(tip).toHaveTextContent('Facts of x');
    await over('x', at(700));
    await expect.element(tip).not.toBeInTheDocument();
    await userEvent.hover(page.getByText('Words of y'));
    await wait(300);
    await expect.element(tip).not.toBeInTheDocument();
  });

  test('come with the keyboard, and over the complete row in a narrow place', async () => {
    const { rerender } = await render(facts('wide'));
    await userEvent.tab();
    await expect.element(tip).toHaveTextContent('Facts of x');
    await rerender(facts('phone'));
    await over('y', 340);
    await expect.element(tip).toHaveTextContent('Facts of y');
  });
});

/** Rows without a title, or a card with its name and its rows. */
const sectionsOf = (...parts: (string | [string, string])[]): RowSection[] =>
  parts.map((part) =>
    typeof part === 'string'
      ? { id: `rows:${part.charAt(0)}`, title: '', rows: part.split('').map(rowOf) }
      : { id: part[0], title: part[0], look: 'card', rows: part[1].split('').map(rowOf) },
  );

describe('the order over all sections', () => {
  test('holds while a person uses the list and 10 seconds after that', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
    try {
      const screen = await render(list(sectionsOf('ab', ['G', 'gh'], 'cd')));
      const next = sectionsOf('c', ['G', 'hg'], 'dab');
      press('b').focus();
      await screen.rerender(list(next));
      expect(order()).toBe('abghcd');
      press('b').blur();
      vi.advanceTimersByTime(9000);
      await screen.rerender(list(sectionsOf(['G', 'hg'], 'cdab')));
      expect(order()).toBe('abghcd');
      vi.advanceTimersByTime(2000);
      await expect.poll(order).toBe('hgcdab');
    } finally {
      vi.useRealTimers();
    }
  });
});
