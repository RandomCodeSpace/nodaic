import { createRef, useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  PinIcon,
  Rows,
  type RowButtons,
  type RowItem,
  type RowsControl,
  type RowSection,
} from '../src/index.ts';
import './rows-wide.css';
import { expectNoFaultsInAnyLook, setLook } from './setup.ts';

const nothing = (): void => undefined;
const asks = (at: number): boolean => at % 3 === 0;
const row = (at: number, more: Partial<RowItem> = {}): RowItem => ({
  id: `r${String(at)}`,
  title: `Row ${String(at)}`,
  state: asks(at)
    ? { tone: 'attention', label: 'Needs you', text: 'gateway' }
    : { tone: 'work', label: 'Works', text: 'gateway' },
  end: '4m',
  wide: {
    lines: [[{ text: 'Which queue may stop', tone: 'attention', strong: true }, ' now'], 'The old one'],
    end: [[{ text: '+4', tone: 'added' }, ' ', { text: '−2', tone: 'removed' }], '2 files'],
  },
  ...more,
});
const many = (count: number): RowItem[] => Array.from({ length: count }, (_, at) => row(at));
const buttonsOf = (id: string): RowButtons =>
  asks(Number(id.slice(1))) ? [{ value: 'answer', label: 'Answer', primary: true }] : undefined;

const press = (id: string): HTMLElement => {
  const found = document.querySelector<HTMLElement>(`[data-key="${id}"]`);
  if (!found) throw new Error(`No ${id}`);
  return found;
};
const li = (id: string): Element => press(id).closest('li') ?? document.body;
const part = (id: string, selector: string): DOMRect => {
  const found = li(id).querySelector(selector);
  if (!found) throw new Error(`No ${selector} in ${id}`);
  return found.getBoundingClientRect();
};
const picture = (): Promise<void> =>
  new Promise((done) => void requestAnimationFrame(() => requestAnimationFrame(() => done())));

type Form = 'wide' | 'list' | 'phone';
function Box({ form = 'wide', children }: { form?: Form; children: ReactElement }): ReactElement {
  return (
    <div className="rows-wide" data-form={form}>
      {children}
    </div>
  );
}

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1320, 700);
});
afterEach(() => {
  document.documentElement.removeAttribute('dir');
});

/** An application that opens a row in the place of the wide part. */
function Page({ count = 30, rtl = false }: { count?: number; rtl?: boolean }): ReactElement {
  const [open, setOpen] = useState<string>();
  return (
    <div dir={rtl ? 'rtl' : undefined}>
      <Box form={open === undefined ? 'wide' : 'list'}>
        <Rows
          label="Threads"
          rows={many(count)}
          current={open}
          onOpen={setOpen}
          onAction={(_, id) => setOpen(id)}
          wide={open === undefined ? 320 : undefined}
          buttonsOf={buttonsOf}
        />
      </Box>
    </div>
  );
}

/** The place of a meter that a person sees. */
const seen = (): string[] =>
  [...document.querySelectorAll('.nd-items-slot, .nd-items-meter')]
    .filter((one) => one.checkVisibility())
    .map(({ className }) => className.replace(' nd', ''));

describe('a row that goes on over the page', () => {
  test.each([
    ['from left to right', false],
    ['from right to left', true],
  ])('keeps its narrow part, its scroll and its focus when the wide part goes away, %s', async (_, rtl) => {
    await render(<Page rtl={rtl} />);
    const view = document.querySelector('.nd-items') ?? document.body;
    view.scrollTop = 300;
    await picture();
    const own = press('r8');
    const parts = ['.nd-items-name', '.nd-items-state', '.nd-items-end'];
    // In a page from right to left, the box of the test is at the other side of the window.
    const placeOf = (): number[] =>
      parts.flatMap((name) => {
        const box = part('r8', name);
        const edge = view.getBoundingClientRect();
        return [box.top, box.bottom, ...(rtl ? [edge.right - box.right] : [box.left - edge.left])].map(
          Math.round,
        );
      });
    const before = placeOf();
    const { width } = part('r8', '.nd-items-name');
    await userEvent.click(own, { position: { x: rtl ? 300 : 900, y: 20 } });
    await expect.element(own).toHaveAttribute('aria-current', 'true');
    await picture();
    expect(press('r8')).toBe(own);
    expect(document.activeElement).toBe(own);
    expect(view.scrollTop).toBe(300);
    expect(placeOf()).toEqual(before);
    expect(Math.round(part('r8', '.nd-items-name').width)).toBe(Math.round(width));
    expect(li('r8').querySelector('.nd-items-line')).toBeNull();
  });

  test('has fixed places, 52 px, and few elements', async () => {
    const child = row(40, { state: undefined, wide: { lines: ['One line'] } });
    await render(
      <Box>
        <Rows
          label="Threads"
          cards
          rows={[row(0), row(1), row(2, { rows: [child] }), row(4, { state: undefined })]}
          wide={320}
          buttonsOf={(id) => (id === 'r40' ? [{ value: 'again', label: 'Try again' }] : buttonsOf(id))}
          onOpen={nothing}
        />
      </Box>,
    );
    const { left: start } = (document.querySelector('.nd-items') ?? document.body).getBoundingClientRect();
    for (const id of ['r0', 'r1', 'r2', 'r4']) {
      expect(li(id).getBoundingClientRect().height, id).toBe(52);
      expect(part(id, '[data-at="first"]').left - start, id).toBe(344);
      expect(start + 1300 - part(id, '[data-at="end"]').right, id).toBe(24);
    }
    expect(li('r40').getBoundingClientRect().height).toBe(32);
    expect(part('r40', '.nd-items-line').left - start).toBe(344);
    expect(part('r40', '.nd-items-slot').left).toBe(part('r0', '.nd-items-slot').left);
    // The press fills the row: the ground, the line of the focus and a click are for all of it.
    expect(press('r0').getBoundingClientRect().width).toBe(li('r0').getBoundingClientRect().width);
    // The press, 3 for the narrow part, 4 lines and 3 words. With a button: its box and itself.
    expect(li('r1').querySelectorAll('*').length).toBe(11);
    expect(li('r0').querySelectorAll('*').length).toBe(13);
    await expectNoFaultsInAnyLook();
  });

  test('says all of its words, and each button says its row', async () => {
    await render(<Page />);
    await expect
      .element(
        page.getByRole('button', {
          name: /^Row 0 Needs you, gateway 4m Which queue may stop now The old one \+4 −2 2 files$/,
        }),
      )
      .toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Answer: Row 0', exact: true })).toBeVisible();
    expect(document.querySelectorAll('.nd-items-list > [role], .nd-items-row [role="row"]')).toHaveLength(0);
  });

  test('the Tab key goes from a row to its buttons, and the arrow keys from there to the next row', async () => {
    await render(<Page />);
    await userEvent.tab();
    expect(document.activeElement).toBe(press('r0'));
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'Answer: Row 0' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(press('r1'));
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'Answer: Row 3' })).toHaveFocus();
    // The press on the button takes the wide part away, and the focus goes to the row.
    await userEvent.keyboard('{Enter}');
    await expect.poll(() => document.activeElement).toBe(press('r3'));
  });

  test('a button tells its row, one that is off tells nothing, and an answer stands in its place', async () => {
    const onAction = vi.fn();
    const onOpen = vi.fn();
    const list = (first: RowButtons): ReactElement => (
      <Box>
        <Rows
          label="Threads"
          rows={many(3)}
          wide={320}
          buttonsOf={(id) => (id === 'r0' ? first : undefined)}
          onAction={onAction}
          onOpen={onOpen}
        />
      </Box>
    );
    const screen = await render(
      list([
        { value: 'deny', label: 'Deny' },
        { value: 'once', label: 'Allow once', off: 'The command is too long' },
      ]),
    );
    await userEvent.click(page.getByRole('button', { name: 'Deny: Row 0' }));
    expect(onAction.mock.calls).toEqual([['deny', 'r0']]);
    await userEvent.click(page.getByRole('button', { name: 'Allow once: Row 0' }), { force: true });
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
    await screen.rerender(list('Denied'));
    await expect.element(page.getByText('Denied')).toBeVisible();
    // The button had the focus.
    await expect.poll(() => document.activeElement).toBe(press('r0'));
  });

  test('asks for the buttons of the rows near the view only, and a new answer draws only its row', async () => {
    const asked = new Set<string>();
    const list = (label: string): ReactElement => (
      <Box>
        <Rows
          label="Threads"
          rows={many(330)}
          wide={320}
          onOpen={nothing}
          buttonsOf={(id) => {
            asked.add(id);
            return [{ value: 'answer', label: id === 'r3' ? label : 'Answer' }];
          }}
        />
      </Box>
    );
    const screen = await render(list('Answer'));
    await expect.poll(() => document.querySelectorAll('.nd-items-row').length).toBeGreaterThan(10);
    expect(asked.size).toBeLessThan(100);
    const changed = new Set<Element | null | undefined>();
    const observer = new MutationObserver((all) => {
      for (const { target } of all)
        changed.add((target instanceof Element ? target : target.parentElement)?.closest('li'));
    });
    const options = { subtree: true, childList: true, attributes: true, characterData: true };
    observer.observe(document.querySelector('.nd-items-list') ?? document.body, options);
    await screen.rerender(list('Reply'));
    await picture();
    expect([...changed]).toEqual([li('r3')]);
    observer.disconnect();
  });

  test('its meter stands beside it, and in its second line without room', async () => {
    const meter = {
      states: [{ value: 'done', label: 'done', tone: 'success' }],
      items: ['done', 'open'],
      text: '1 of 2',
    } as const;
    const list = (form: Form): ReactElement => (
      <Box form={form}>
        <Rows label="Threads" rows={[row(1, { meter })]} wide={320} onOpen={nothing} />
      </Box>
    );
    const screen = await render(list('wide'));
    expect(seen()).toEqual(['nd-items-slot']);
    await screen.rerender(list('phone'));
    expect(seen()).toEqual(['nd-items-meter']);
  });
});

test('without room, the words and the buttons stand below what waits, and all others keep 52 px', async () => {
  const onAction = vi.fn();
  await render(
    <Box form="phone">
      <Rows
        label="Threads"
        rows={many(4)}
        wide={320}
        buttonsOf={buttonsOf}
        onAction={onAction}
        onOpen={nothing}
      />
    </Box>,
  );
  expect(li('r1').getBoundingClientRect().height).toBe(52);
  const [title, first, second, button] = [
    '.nd-items-name',
    '[data-at="first"]',
    '[data-at="second"]',
    '.nd-button',
  ].map((name) => part('r0', name));
  expect(first?.top).toBeGreaterThanOrEqual(title?.bottom ?? Infinity);
  expect(second?.top).toBeGreaterThanOrEqual(first?.bottom ?? Infinity);
  expect(button?.top).toBeGreaterThanOrEqual(second?.bottom ?? Infinity);
  expect(button?.height).toBe(40);
  expect(li('r0').getBoundingClientRect().bottom).toBeGreaterThan(button?.bottom ?? Infinity);
  expect(document.querySelector('.nd-items')?.scrollWidth).toBeLessThanOrEqual(390);
  await userEvent.click(page.getByRole('button', { name: 'Answer: Row 0' }));
  expect(onAction).toHaveBeenLastCalledWith('answer', 'r0');
  await expectNoFaultsInAnyLook();
});

const work = (id: string, wide?: RowItem['wide']): RowItem => ({
  id,
  title: `Row ${id}`,
  state: { tone: 'work', label: 'Works', text: 'notes-site' },
  end: '2m',
  ...(wide && { wide }),
});

test('without room, a row that works says what it does in the place of its state', async () => {
  await render(
    <Box form="phone">
      <Rows
        label="Threads"
        rows={[
          work('a', {
            lines: [['Running tests ', { text: 'a long command '.repeat(9), code: true }], 'More'],
          }),
          work('b'),
          { id: 'c', title: 'Row c', detail: 'notes-site', wide: { lines: ['The last answer'] } },
        ]}
        wide={320}
        onOpen={nothing}
      />
    </Box>,
  );
  const [name, line] = ['.nd-items-name', '[data-at="first"]'].map((one) => part('a', one));
  expect(li('a').getBoundingClientRect().height).toBe(52);
  expect(line?.top).toBeGreaterThanOrEqual(name?.bottom ?? Infinity);
  expect(line?.height).toBeLessThan(24);
  expect(part('a', '.nd-items-state')?.width).toBe(1);
  expect(part('a', '[data-at="second"]')?.height).toBe(0);
  expect(part('b', '.nd-items-state')?.width).toBeGreaterThan(100);
  expect(part('c', '[data-at="only"]')?.height).toBe(0);
  expect(document.querySelector('.nd-items')?.scrollWidth).toBeLessThanOrEqual(390);
  await expect.element(page.getByRole('button', { name: /Row a.*Works/ })).toBeVisible();
});

test('without room, all that waits for a person wraps, and the marks stand at the end of a line', async () => {
  const signs = [{ label: 'Two more', icon: <PinIcon /> }];
  const long = 'Pick every platform that the next version has, and say why. '.repeat(3);
  const meter = {
    states: [{ value: 'done', label: 'done', tone: 'success' }],
    items: ['done', 'open'],
    text: '1 of 2',
  } as const;
  const rows = [
    row(0, { signs, wide: { lines: [long, 'The second'] } }),
    row(3, { signs, wide: { lines: [long, 'The second'] } }),
    row(1, { signs, meter, wide: { lines: [long] } }),
  ];
  await render(
    <Box form="phone">
      <Rows
        label="Threads"
        rows={rows}
        wide={320}
        buttonsOf={(id) => (id === 'r0' ? buttonsOf(id) : undefined)}
        onOpen={nothing}
      />
    </Box>,
  );
  const lines = ['[data-at="first"]', '[data-at="second"]'];
  const places = (id: string): (number | undefined)[] =>
    lines.flatMap((name) => {
      const { top, height } = part(id, name);
      return [Math.round(top - li(id).getBoundingClientRect().top), Math.round(height)];
    });
  expect(places('r3')).toEqual(places('r0'));
  expect(part('r3', '[data-at="first"]').height).toBeGreaterThan(40);
  expect(part('r3', '.nd-items-last').width).toBe(1);
  // The area of a button for a finger is 3 px higher than the button, and it takes no press from the row.
  expect(part('r0', '.nd-button').top - press('r0').getBoundingClientRect().bottom).toBeCloseTo(3, 1);
  const [words, last] = ['[data-at="only"]', '.nd-items-last'].map((name) => part('r1', name));
  expect(li('r1').getBoundingClientRect().height).toBe(52);
  expect(last?.left).toBeGreaterThanOrEqual(words?.right ?? Infinity);
  expect(last?.right).toBeCloseTo(part('r1', '.nd-items-end').right, 0);
  expect(part('r1', '.nd-items-last > :last-child').left - part('r1', '.nd-items-meter').right).toBeCloseTo(
    8,
    1,
  );
});

test('a row that leaves keeps its words, and Undo stands where the buttons are', async () => {
  const control = createRef<RowsControl>();
  const list = (rows: RowItem[]): ReactElement => (
    <Box>
      <Rows label="Threads" control={control} rows={rows} wide={320} buttonsOf={buttonsOf} onOpen={nothing} />
    </Box>
  );
  const screen = await render(list(many(6)));
  const before = part('r3', '.nd-items-slot');
  const next = press('r4').getBoundingClientRect().top;
  control.current?.leave('r3', { text: 'Settled', onUndo: nothing });
  await screen.rerender(list(many(6).filter(({ id }) => id !== 'r3')));
  const undo = page.getByRole('button', { name: 'Undo: Row 3, Settled' });
  await expect.element(undo).toBeVisible();
  expect(undo.element().getBoundingClientRect().left).toBe(before.left);
  expect(press('r4').getBoundingClientRect().top).toBe(next);
  expect(undo.element().closest('li')?.textContent).toContain('The old one');
  await expectNoFaultsInAnyLook();
});

const question = (id: string, onKeep: () => void): ReactElement => (
  <>
    <p>4 files of {id} are not committed.</p>
    <div>
      <Button size="small" onClick={onKeep}>
        Keep it
      </Button>
    </div>
  </>
);

describe('a part below a row', () => {
  const onOpen = vi.fn();
  function Settle({ form = 'wide', cards = false }: { form?: Form; cards?: boolean }): ReactElement {
    const [asked, setAsked] = useState<string | null>(null);
    const rows = many(6);
    return (
      <Box form={form}>
        <Rows
          label="Threads"
          cards={cards}
          rows={cards ? [row(0, { rows: [row(9)] }), ...rows.slice(1)] : rows}
          wide={320}
          onOpen={onOpen}
          opened={asked}
          onOpenedChange={setAsked}
          contentOf={(id) => question(id, () => setAsked(null))}
          buttonsOf={(id) => [
            { value: 'settle', label: 'Settle', off: asked === id ? 'Answer the question' : undefined },
          ]}
          onAction={(_, id) => setAsked(id)}
        />
      </Box>
    );
  }
  const settle = page.getByRole('button', { name: 'Settle: Row 0' });

  test.each<[Form, boolean]>([
    ['wide', false],
    ['wide', true],
    ['phone', false],
  ])('opens from a button, and not from a press on the row: %s, in a card: %s', async (form, cards) => {
    onOpen.mockClear();
    await render(<Settle form={form} cards={cards} />);
    await userEvent.click(press('r0'), { position: { x: 100, y: 15 } });
    expect(onOpen).toHaveBeenCalledWith('r0');
    expect(document.querySelector('.nd-open-card')).toBeNull();
    const { top } = part('r0', '.nd-items-name');
    await userEvent.click(settle);
    const card = page.getByRole('group', { name: 'Row 0' });
    await expect.element(card).toHaveFocus();
    await expect.element(settle).toHaveAttribute('aria-disabled', 'true');
    if (form === 'wide') {
      // Nothing above it moves, and its two parts are in the columns of the row.
      expect(part('r0', '.nd-items-name').top).toBe(top);
      expect(part('r0', 'p').left).toBe(part('r0', '.nd-items-line').left);
      expect(part('r0', '.nd-open-card .nd-button').left).toBe(part('r0', '.nd-items-slot').left);
    }
    await expectNoFaultsInAnyLook();
    await userEvent.keyboard('{Escape}');
    await expect.element(card).not.toBeInTheDocument();
    await expect.element(settle).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'Keep it' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect.element(settle).toHaveFocus();
  });
});

const marks = (): string[] => {
  if (!('highlights' in CSS)) return [];
  return [...(CSS.highlights.get(['nd', 'items', 'found'].join('-')) ?? [])]
    .map(String)
    .toSorted((one, two) => one.localeCompare(two));
};

describe('the words of a search', () => {
  const sections: RowSection[] = [
    {
      id: 'a',
      title: 'Threads',
      rows: [
        row(1, {
          title: 'Draft the release note',
          state: undefined,
          detail: 'RELEASE',
          wide: { lines: [['The re', { text: 'lease', code: true }, ' job'], 'and the releases'] },
        }),
        row(2),
      ],
    },
  ];
  const list = (words: string[] | undefined, wide?: number): ReactElement => (
    <Box>
      <Rows label="Threads" sections={sections} marks={words} wide={wide} onOpen={nothing} />
    </Box>
  );

  test.runIf('highlights' in CSS)('have a mark in each line of a row, and no element', async () => {
    const screen = await render(list(undefined, 320));
    const count = document.querySelectorAll('.nd-items *').length;
    expect(marks()).toEqual([]);
    await screen.rerender(list([' release ', ''], 320));
    await expect.poll(marks).toHaveLength(4);
    expect(new Set(marks().map((word) => word.toLowerCase()))).toEqual(new Set(['release']));
    expect(document.querySelectorAll('.nd-items *').length).toBe(count);
    await screen.rerender(list(['release', 'draft']));
    await expect.poll(marks).toHaveLength(3);
    await expectNoFaultsInAnyLook();
    await screen.unmount();
    expect(marks()).toEqual([]);
  });
});
