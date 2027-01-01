import { createRef, useState, type ReactElement } from 'react';
import { beforeEach, describe, expect, test, vi, onTestFinished } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  CircleCrossIcon,
  PinIcon,
  Rows,
  TooltipProvider,
  type RowItem,
  type RowSection,
  type RowsControl,
} from '../src/index.ts';
import './rows.css';
import { expectNoFaults, setLook } from './setup.ts';

const start = Date.now();
const row = (at: number, more: Partial<RowItem> = {}): RowItem => ({
  id: `r${String(at)}`,
  title: `Row ${String(at)}`,
  ...(at % 7 ? { detail: `project ${String(at % 5)}` } : { state: { tone: 'danger', label: 'Failed' } }),
  since: start - at * 60_000,
  ...more,
});
const many = (count: number): RowItem[] => Array.from({ length: count }, (_, at) => row(at));
const press = (id: string): HTMLElement | null => document.querySelector(`[data-key="${id}"]`);
const elements = (id: string): number | undefined => press(id)?.closest('li')?.querySelectorAll('*').length;
const view = (): HTMLElement | null => document.querySelector('.nd-items');
const wait = (time: number): Promise<void> => new Promise((done) => void setTimeout(done, time));

function Box({ children }: { children: ReactElement }): ReactElement {
  return <div className="rows-box">{children}</div>;
}

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(600, 700);
});

test('has few elements for each row, and only the rows near the view', async () => {
  await render(
    <Box>
      <Rows label="Threads" rows={many(3000)} current="r3" onOpen={() => undefined} />
    </Box>,
  );
  await wait(300);
  const all = document.querySelectorAll('.nd-items-row');
  expect(all.length).toBeLessThan(80);
  // Its press, the title, the second line and the time
  expect(elements('r1')).toBe(4);
  expect(elements('r7')).toBe(4);
  expect(view()?.scrollHeight).toBe(3000 * 52 + 14);
  await expect.element(page.getByRole('button', { name: /Row 3 / })).toHaveAttribute('aria-current', 'true');
  await expectNoFaults();
});

const list = (end: string): ReactElement => (
  <Box>
    <Rows label="Threads" rows={[...many(4), row(4, { end }), row(5)]} onOpen={() => undefined} />
  </Box>
);
test('a change in one row draws only this row, also with new objects for all', async () => {
  const screen = await render(list('4m'));
  await wait(1200);
  const changed = new Set<Element | null>();
  const observer = new MutationObserver((all) => {
    for (const { target } of all) {
      const element = target instanceof Element ? target : target.parentElement;
      // A full minute can pass during the test.
      if (element?.closest('time')) continue;
      changed.add(element?.closest('li') ?? element);
    }
  });
  observer.observe(view() ?? document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    characterData: true,
  });
  await screen.rerender(list('4m'));
  await wait(100);
  expect([...changed]).toEqual([]);
  await screen.rerender(list('5m'));
  await wait(100);
  expect([...changed]).toEqual([press('r4')?.closest('li')]);
  observer.disconnect();
});

const active = (): string | null | undefined => document.activeElement?.getAttribute('data-key');
test('the keys go through rows, sections and the rows below a row', async () => {
  const sections: RowSection[] = [
    { id: 'wait', title: 'Waiting', rows: [row(0), row(1, { rows: [row(2), row(3)] })] },
    { id: 'done', title: 'Done', folds: true, rows: [row(5), row(6)] },
  ];
  const onOpen = vi.fn();
  await render(
    <Box>
      <Rows label="Threads" sections={sections} onOpen={onOpen} />
    </Box>,
  );
  await userEvent.click(page.getByRole('button', { name: /Row 0/ }));
  expect(onOpen).toHaveBeenLastCalledWith('r0');
  await userEvent.keyboard('{ArrowDown}');
  expect(active()).toBe('r1');
  await userEvent.keyboard('{ArrowRight}{ArrowDown}');
  await expect.poll(active).toBe('r2');
  await userEvent.keyboard('{Enter}');
  expect(onOpen).toHaveBeenLastCalledWith('r2');
  await userEvent.keyboard('{ArrowLeft}');
  expect(active()).toBe('r1');
  await userEvent.keyboard('{ArrowLeft}');
  await expect.poll(() => press('r2')).toBeNull();
  await userEvent.keyboard('{ArrowDown}');
  expect(active()).toBe(' done');
  await userEvent.keyboard('{ArrowLeft}');
  await expect.poll(() => press('r5')).toBeNull();
  // Only one of them is a stop of the Tab key.
  expect(document.querySelectorAll('.nd-items [data-key][tabindex="0"]')).toHaveLength(1);
  await expectNoFaults();
});

test('the toolbar comes to the row, and the row keeps its height', async () => {
  const onAction = vi.fn();
  await render(
    <Box>
      <Rows
        label="Threads"
        rows={many(30)}
        onOpen={() => undefined}
        actions={() => [
          { value: 'pin', label: 'Pin', icon: <PinIcon />, inRow: true },
          { value: 'remove', label: 'Remove', danger: true },
        ]}
        onAction={onAction}
      />
    </Box>,
  );
  const second = press('r2')?.closest('li');
  if (!second) throw new Error('No row');
  const own = second.offsetHeight;
  await userEvent.hover(second);
  await expect.element(page.getByRole('button', { name: 'Pin' })).toBeVisible();
  expect(second.offsetHeight).toBe(own);
  expect(second.contains(page.getByRole('button', { name: 'Pin' }).element())).toBe(true);
  await page.getByRole('button', { name: 'Pin' }).click();
  expect(onAction).toHaveBeenLastCalledWith('pin', 'r2');
  // With the keyboard, the toolbar comes with the focus, and Tab goes into it.
  press('r5')?.focus();
  await userEvent.keyboard('{ArrowDown}{Tab}');
  expect(document.activeElement).toBe(page.getByRole('button', { name: 'Pin' }).element());
  await userEvent.keyboard('{Enter}');
  expect(onAction).toHaveBeenLastCalledWith('pin', 'r6');
});

/** The first action takes the row out of the data, at once or later. */
function Going({ later = 0, count = 5 }: { later?: number; count?: number }): ReactElement {
  const [rows, setRows] = useState(many(count));
  const take = (id: string): void => setRows((old) => old.filter((one) => one.id !== id));
  return (
    <Box>
      <Rows
        label="Threads"
        rows={rows}
        onOpen={() => undefined}
        empty="No threads."
        actions={() => [
          { value: 'done', label: 'Finish', icon: <CircleCrossIcon />, inRow: true },
          { value: 'other', label: 'Other', icon: <PinIcon /> },
        ]}
        onAction={(_, id) => (later ? void setTimeout(() => take(id), later) : take(id))}
      />
    </Box>
  );
}

describe('a row with the focus goes away', () => {
  test.each([0, 60])('through its small button with the keyboard, after %i ms', async (later) => {
    await render(<Going later={later} />);
    for (const [before, from, to] of [
      ['r0', 'r1', 'r2'],
      ['r3', 'r4', 'r3'],
    ] as const) {
      press(before)?.focus();
      await userEvent.keyboard('{ArrowDown}{Tab}');
      expect(document.activeElement).toBe(page.getByRole('button', { name: 'Finish' }).element());
      await userEvent.keyboard('{Enter}');
      await expect.poll(() => press(from)).toBeNull();
      await expect.poll(active).toBe(to);
    }
  });

  test('through its menu, and the last one leaves the focus in the list', async () => {
    await render(<Going count={2} />);
    press('r0')?.focus();
    for (const next of ['r1', null]) {
      await userEvent.keyboard('{Shift>}{F10}{/Shift}');
      await page.getByRole('menuitem', { name: 'Finish' }).click();
      await expect.poll(active).toBe(next);
    }
    expect(document.activeElement).toBe(view());
  });

  test('without the focus in the list, nothing takes it', async () => {
    const { rerender } = await render(
      <Box>
        <Rows label="Threads" rows={many(5)} onOpen={() => undefined} />
      </Box>,
    );
    press('r1')?.focus();
    press('r1')?.blur();
    await wait(0);
    await rerender(
      <Box>
        <Rows label="Threads" rows={many(5).toSpliced(1, 1)} onOpen={() => undefined} />
      </Box>,
    );
    expect(press('r1')).toBeNull();
    expect(document.activeElement).toBe(document.body);
  });
});

test('the name of a tile is said once, with a state and without one', async () => {
  const tile = { text: 'N', series: 2, label: 'notes' } as const;
  const works = { tone: 'work', label: 'Works' } as const;
  await render(
    <Box>
      <Rows
        label="Threads"
        rows={[row(1, { tile, detail: '1 failed' }), row(2, { tile, state: works })]}
        onOpen={() => undefined}
      />
    </Box>,
  );
  for (const [id, name] of [
    ['r1', '1 failed notes'],
    ['r2', 'Works, notes'],
  ] as const) {
    const own = press(id);
    await expect.element(page.getByRole('button', { name: new RegExp(`^Row . ${name} `) })).toBeVisible();
    expect(own?.querySelector('.nd-tile')?.getAttribute('data-name')).toBe('notes');
  }
});

test('an empty list says so', async () => {
  await render(
    <Box>
      <Rows label="Threads" rows={[]} empty="No threads yet." />
    </Box>,
  );
  await expect.element(page.getByText('No threads yet.')).toBeVisible();
});

const doneState = { value: 'done', label: 'done', tone: 'success' } as const;
const kinds: RowSection[] = [
  {
    id: 'pins',
    title: 'Pinned',
    look: 'tray',
    icon: <PinIcon />,
    rows: [row(1), row(2, { detail: undefined })],
  },
  {
    id: 'all',
    title: 'All',
    folds: true,
    rows: [
      row(3, {
        tile: { text: 'N', series: 2 },
        rows: [row(4, { detail: undefined }), row(5, { state: { tone: 'work', label: 'Works' } })],
        meter: { states: [doneState], items: ['done', 'done'] },
      }),
      row(6, { rows: [row(8)] }),
      row(9, {
        tile: { text: 'N', series: 2, label: 'notes' },
        state: {
          tone: 'attention',
          label: 'Needs an answer',
          text: 'Which of the two queues may stop for one minute?',
          more: 'staging',
        },
        meter: { states: [doneState], items: ['done', 'done', 'done', 'done'], text: '4 of 4' },
        signs: [
          { icon: <CircleCrossIcon />, label: 'Draft' },
          { text: '+2', label: 'Two more' },
        ],
      }),
    ],
  },
];

const height = (element: Element | null | undefined): number => element?.getBoundingClientRect().height ?? 0;
test.for(['paper', 'transit'])(
  'each kind of row has the height that the list expects, in %s',
  async (look) => {
    setLook(look, 'light');
    await render(
      <Box>
        <Rows label="Threads" sections={kinds} cards current="r5" onOpen={() => undefined} />
      </Box>,
    );
    await expect.poll(() => press('r9')).not.toBeNull();
    expect(['r1', 'r2', 'r3', 'r4', 'r5', 'r9'].map((id) => height(press(id)?.closest('li')))).toEqual([
      52, 32, 52, 32, 32, 52,
    ]);
    // Tray: 4 around, title, rows, 10 after it. Title. Card with its line and space on both sides, card after it, row.
    expect([...document.querySelectorAll('.nd-items-list > li')].map(height)).toEqual([
      8 + 28 + 52 + 32 + 10,
      28,
      2 + 52 + 32 + 32 + 12,
      2 + 52 + 32 + 6,
      52,
    ]);
    // The words are cut, and what stands after them is not.
    const [state, last, time] = ['.nd-items-state', '.nd-items-last', '.nd-items-time'].map((part) =>
      press('r9')?.querySelector<HTMLElement>(part),
    );
    expect(state && state.scrollWidth > state.clientWidth).toBe(true);
    expect(last && last.scrollWidth <= last.clientWidth).toBe(true);
    expect(last?.getBoundingClientRect().top).toBe(state?.getBoundingClientRect().top);
    const { width: far, height: thick } = last?.querySelector('svg')?.getBoundingClientRect() ?? {};
    expect([far, thick]).toEqual([54, 4]);
    expect(last?.getBoundingClientRect().right).toBeCloseTo(time?.getBoundingClientRect().right ?? 0, 0);
    await expectNoFaults();
  },
);

test.for(['ltr', 'rtl'])(
  'a long text keeps its start, and the point stays at the side of the page, %s',
  async (dir) => {
    document.documentElement.setAttribute('dir', dir);
    onTestFinished(() => document.documentElement.removeAttribute('dir'));
    const [latin, arabic] = [
      'A very long title that has no room in this list. ',
      'عنوان طويل جدا لا مكان له في هذه القائمة. ',
    ];
    const rows = [latin, arabic].map((text, at) => ({
      id: String(at),
      title: text.repeat(3),
      state: { tone: 'work' as const, label: 'Works', text: text.repeat(3) },
    }));
    await render(
      <Box>
        <Rows label="Threads" sections={[{ id: 'all', title: 'All', rows }]} onOpen={() => undefined} />
      </Box>,
    );
    for (const [id, own] of [
      ['0', 'ltr'],
      ['1', 'rtl'],
    ] as const) {
      for (const part of ['.nd-items-name', '.nd-items-state']) {
        const element = press(id)?.querySelector(part);
        expect(element && getComputedStyle(element).direction).toBe(own);
      }
      const state = press(id)?.querySelector<HTMLElement>('.nd-items-state');
      const point = state && getComputedStyle(state, '::before');
      // Where the words go the way of the page, the point is a part of the line.
      expect(point?.position).toBe(own === dir ? 'static' : 'absolute');
    }
  },
);

test('in a card, what stands at the end is there without a state too, and a long title leaves room for the reason', async () => {
  await render(
    <Box>
      <Rows
        label="Threads"
        cards
        sections={[
          {
            id: 'all',
            title: 'All',
            rows: [
              row(1, {
                rows: [
                  { id: 'a', title: 'No state', end: '12' },
                  {
                    id: 'b',
                    title: 'A child with a very long title that has no room in this list at all',
                    state: {
                      tone: 'danger',
                      label: 'Failed',
                      text: 'The tool is not there, and nobody knows why',
                    },
                    end: '12',
                  },
                ],
              }),
            ],
          },
        ]}
        onOpen={() => undefined}
      />
    </Box>,
  );
  const [first, second] = ['a', 'b'].map((id) =>
    press(id)?.querySelector('.nd-items-end')?.getBoundingClientRect(),
  );
  expect(first?.right).toBeCloseTo(second?.right ?? 0, 0);
  const [title, reason] = ['.nd-items-name', '.nd-items-state'].map(
    (part) => press('b')?.querySelector(part)?.getBoundingClientRect().width ?? 0,
  );
  expect((reason ?? 0) / ((title ?? 0) + (reason ?? 0))).toBeGreaterThan(0.3);
});

test('a screen reader hears the title, the state and the time', async () => {
  await render(
    <Box>
      <Rows label="Threads" sections={kinds} onOpen={() => undefined} />
    </Box>,
  );
  await expect
    .element(
      page.getByRole('button', {
        name: /^Row 9 Needs an answer, Which .* staging, notes 4 of 4, Draft, Two more \d+m$/,
      }),
    )
    .toBeVisible();
});

/** All that needs a piece of its own in each picture. */
const paintPieces = (item: Element | null | undefined): number =>
  [...(item?.querySelectorAll('*') ?? [])].filter((element) => {
    const { overflowX, opacity, transform, rotate, clipPath } = getComputedStyle(element);
    return (
      overflowX !== 'visible' ||
      opacity !== '1' ||
      [transform, rotate, clipPath].some((value) => value !== 'none')
    );
  }).length;
test('a row has at most three pieces for the painter', async () => {
  await render(
    <Box>
      <Rows label="Threads" sections={kinds} cards onOpen={() => undefined} />
    </Box>,
  );
  for (const id of ['r1', 'r3', 'r5', 'r9']) expect(paintPieces(press(id)?.closest('li'))).toBe(2);
  // All of them together, with the icon and the letters
  expect(elements('r9')).toBeLessThanOrEqual(11);
});

test.each([false, true])(
  'the current row stays in view when a part below the list takes some of its height, with cards %s',
  async (cards) => {
    await render(
      <Box>
        <Rows label="Threads" rows={many(40)} cards={cards} current="r8" onOpen={() => undefined} />
      </Box>,
    );
    const box = document.querySelector<HTMLElement>('.rows-box');
    const spaceBelow = (): number => {
      const end = press('r8')?.closest('.nd-items-row')?.getBoundingClientRect().bottom ?? Infinity;
      return (view()?.getBoundingClientRect().bottom ?? 0) - end;
    };
    const lower = async (size: number): Promise<void> => {
      box?.style.setProperty('block-size', `${String(size)}px`);
      await wait(200);
    };
    await wait(200);
    expect(view()?.scrollTop).toBe(0);
    expect(spaceBelow()).toBeGreaterThan(0);
    await lower(300);
    expect(spaceBelow()).toBeCloseTo(8, 0);
    const top = view()?.scrollTop;
    await lower(500);
    expect(view()?.scrollTop).toBe(top);
    // The reader went away from it, so it takes nobody back.
    for (const place of [0, 1200]) {
      await lower(300);
      view()?.scrollTo({ top: place, behavior: 'instant' });
      await wait(300);
      await lower(200);
      expect(view()?.scrollTop).toBe(place);
    }
  },
);

test('a closed row shows that the current one is in it, and the title of a section has no stop', async () => {
  await render(
    <Box>
      <Rows label="Threads" sections={kinds} cards current="r5" onOpen={() => undefined} />
    </Box>,
  );
  expect(press('r5')?.getAttribute('aria-current')).toBe('true');
  press('r5')?.focus();
  await userEvent.keyboard('{ArrowLeft}');
  expect(active()).toBe('r3');
  await userEvent.keyboard('{ArrowLeft}');
  await expect.poll(() => press('r5')).toBeNull();
  expect(press('r3')?.getAttribute('aria-current')).toBe('location');
  await userEvent.keyboard('{Home}');
  expect(active()).toBe('r1');
  await userEvent.keyboard('{ArrowUp}');
  expect(active()).toBe('r1');
  await userEvent.keyboard('{End}');
  expect(active()).toBe('r9');
});

test('an open card shows its arrow only while a person uses it, and a closed one always', async () => {
  await render(
    <Box>
      <Rows label="Threads" sections={kinds} cards onOpen={() => undefined} />
    </Box>,
  );
  await userEvent.hover(document.documentElement, { position: { x: 590, y: 690 } });
  const arrow = page.getByRole('button', { name: 'Rows in Row 3' });
  const shows = (): string | undefined => {
    const icon = arrow.element().querySelector('.nd-icon');
    return icon ? getComputedStyle(icon).visibility : undefined;
  };
  expect(shows()).toBe('hidden');
  const before = press('r3')?.getBoundingClientRect().height;
  await userEvent.hover(page.getByText('Row 3'));
  expect(shows()).toBe('visible');
  const place = arrow.element().getBoundingClientRect().x;
  await arrow.click();
  await expect.poll(() => press('r4')).toBeNull();
  expect(arrow.element().getBoundingClientRect().x).toBe(place);
  expect(press('r3')?.getBoundingClientRect().height).toBe(before);
  await userEvent.hover(document.documentElement, { position: { x: 590, y: 690 } });
  expect(shows()).toBe('visible');
  // The time stands beside the arrow, and not below it.
  const time = press('r3')?.querySelector('.nd-items-time')?.getBoundingClientRect();
  expect(time?.right).toBeLessThanOrEqual(place);
});

test('a pointer on a row gives no new value to the parts of the row, only to the toolbar', async () => {
  await render(
    <Box>
      <Rows
        label="Threads"
        rows={many(6)}
        onOpen={() => undefined}
        actions={() => [{ value: 'done', label: 'Done', icon: <PinIcon />, inRow: true }]}
      />
    </Box>,
  );
  await userEvent.hover(page.getByText('Row 2'));
  await expect.element(page.getByRole('button', { name: 'Done' })).toBeVisible();
  const [parts, tools] = ['.nd-items-press, .nd-items-press *', '.nd-row-tools'].map((selector) =>
    [...(press('r2')?.closest('li')?.querySelectorAll(selector) ?? [])].map((part) =>
      getComputedStyle(part).getPropertyValue('--nd-items-over'),
    ),
  );
  // With a normal variable, each move of the pointer makes a new style for all of them.
  expect(new Set(parts)).toEqual(new Set(['']));
  expect(tools).toHaveLength(1);
  expect(tools).not.toContain('');
});

/** The row that has the toolbar. */
const toolsIn = (): string | null | undefined =>
  document.querySelector('.nd-row-tools')?.closest('li')?.querySelector('.nd-items-name')?.textContent;
test('a pointer that goes past changes nothing in the page, and one that rests gets the toolbar', async () => {
  const onOpen = vi.fn();
  await render(
    <Box>
      <Rows
        label="Threads"
        rows={many(8)}
        onOpen={onOpen}
        actions={() => [{ value: 'done', label: 'Done', icon: <PinIcon />, inRow: true }]}
      />
    </Box>,
  );
  await userEvent.hover(document.documentElement, { position: { x: 590, y: 690 } });
  await wait(150);
  const watch = new MutationObserver(() => undefined);
  watch.observe(view() ?? document.body, {
    attributes: true,
    childList: true,
    characterData: true,
    subtree: true,
  });
  onTestFinished(() => watch.disconnect());
  for (const key of ['r0', 'r1', 'r2', 'r3', 'r4'])
    press(key)?.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }));
  expect(watch.takeRecords()).toEqual([]);
  await expect.poll(toolsIn).toBe('Row 4');
  // The toolbar does not come between the two halves of a press, because the row would not get the press.
  let between: number | undefined;
  view()?.addEventListener('pointerdown', () => void watch.takeRecords(), { capture: true });
  view()?.addEventListener('pointerup', () => void (between = watch.takeRecords().length), { capture: true });
  await userEvent.click(page.getByText('Row 5'), { delay: 250 });
  expect(between).toBe(0);
  expect(onOpen).toHaveBeenCalledTimes(1);
  await expect.poll(toolsIn).toBe('Row 5');
});

describe('the toolbar of a row that the pointer crosses', () => {
  const step = 20;
  /** Moves the pointer in a row, one step each 20 ms. True for each step after which the toolbar is there. */
  async function cross(steps: number, down: number, side: number): Promise<boolean[]> {
    const part = press('r3');
    const seen: boolean[] = [];
    for (let at = 0; at <= steps; at += 1) {
      const place = {
        bubbles: true,
        pointerType: 'mouse',
        clientX: 40 + at * side,
        clientY: 200 + at * down,
      };
      part?.dispatchEvent(new PointerEvent(at === 0 ? 'pointerover' : 'pointermove', place));
      await vi.advanceTimersByTimeAsync(step);
      seen.push(toolsIn() === 'Row 3');
    }
    return seen;
  }

  beforeEach(async () => {
    await render(
      <Box>
        <Rows
          label="Threads"
          rows={many(8)}
          onOpen={() => undefined}
          actions={() => [{ value: 'done', label: 'Done', icon: <PinIcon />, inRow: true }]}
        />
      </Box>,
    );
    await userEvent.hover(document.documentElement, { position: { x: 590, y: 690 } });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
    onTestFinished(() => void vi.useRealTimers());
  });

  test('does not come on the way down, and comes when the pointer stops', async () => {
    expect(await cross(8, 6, 1)).not.toContain(true);
    await vi.advanceTimersByTimeAsync(60);
    expect(toolsIn()).toBe('Row 3');
  });

  test('comes on the way to the side, because the buttons are there', async () => {
    expect((await cross(4, 1, 12)).at(-1)).toBe(true);
  });

  test('comes after 300 ms also if the pointer never stops', async () => {
    const seen = await cross(20, 6, 0);
    expect(seen.indexOf(true) * step).toBeGreaterThanOrEqual(240);
    expect(seen.at(-1)).toBe(true);
  });
});

test('letters go to the row that starts with them', async () => {
  const named = ['Ada', 'Bell', 'Boole', 'Curie', 'Bohr one'].map((title, at) => row(at, { title }));
  await render(
    <Box>
      <Rows label="Names" rows={named} onOpen={() => undefined} />
    </Box>,
  );
  press('r0')?.focus();
  await userEvent.keyboard('b');
  expect(active()).toBe('r1');
  await userEvent.keyboard('b');
  expect(active()).toBe('r2');
  await wait(900);
  await userEvent.keyboard('boh');
  expect(active()).toBe('r4');
});

test('from right to left, the arrows turn too', async () => {
  await render(
    <div dir="rtl">
      <Box>
        <Rows label="Threads" sections={kinds} cards onOpen={() => undefined} />
      </Box>
    </div>,
  );
  press('r3')?.focus();
  await userEvent.keyboard('{ArrowRight}');
  await expect.poll(() => press('r4')).toBeNull();
  await userEvent.keyboard('{ArrowLeft}');
  await expect.poll(() => press('r4')).not.toBeNull();
  const [title, time] = ['.nd-items-name', '.nd-items-time'].map(
    (part) => press('r1')?.querySelector(part)?.getBoundingClientRect().left ?? 0,
  );
  expect(title).toBeGreaterThan(time ?? 0);
});

test('F2 and a double click give a row a new name in its place', async () => {
  const onRename = vi.fn();
  await render(
    <Box>
      <Rows
        label="Threads"
        rows={many(4)}
        onOpen={() => undefined}
        rename={{ label: 'Name', onRename, can: (id) => id !== 'r3' }}
      />
    </Box>,
  );
  const title = (): DOMRect | undefined =>
    press('r1')?.querySelector('.nd-items-name')?.getBoundingClientRect();
  const before = title();
  const own = press('r1')?.closest('li')?.offsetHeight;
  press('r1')?.focus();
  await userEvent.keyboard('{F2}');
  const field = page.getByRole('textbox', { name: 'Name' });
  await expect.element(field).toHaveFocus();
  const input = field.element();
  expect(input.closest('li')?.offsetHeight).toBe(own);
  // The letters stay in their place.
  expect(input.getBoundingClientRect().left + 4).toBeCloseTo(before?.left ?? 0, 0);
  await userEvent.keyboard('New name{Enter}');
  expect(onRename).toHaveBeenLastCalledWith('New name', 'r1');
  await expect.poll(active).toBe('r1');
  await userEvent.dblClick(page.getByRole('button', { name: /Row 2/ }));
  await expect.element(field).toHaveValue('Row 2');
  await userEvent.keyboard('Other{Escape}');
  expect(onRename).toHaveBeenCalledTimes(1);
  await expect.poll(active).toBe('r2');
  await userEvent.keyboard('{ArrowDown}{F2}');
  await expect.element(field).not.toBeInTheDocument();
});

const inOrder = (ids: number[]): ReactElement => (
  <Box>
    <Rows label="Threads" rows={ids.map((at) => row(at))} onOpen={() => undefined} />
  </Box>
);
const order = (): string =>
  [...document.querySelectorAll<HTMLElement>('.nd-items-press')]
    .map(({ dataset }) => dataset['key'])
    .join(' ');
test('known rows keep their order while a person uses the list', async () => {
  // A pointer over the list is a use too.
  await userEvent.hover(document.documentElement, { position: { x: 590, y: 690 } });
  const screen = await render(inOrder([1, 2, 3]));
  await screen.rerender(inOrder([3, 1, 2]));
  expect(order()).toBe('r3 r1 r2');
  press('r1')?.focus();
  await screen.rerender(inOrder([4, 2, 1, 3]));
  expect(order()).toBe('r4 r3 r1 r2');
  await screen.rerender(inOrder([4, 2, 1]));
  expect(order()).toBe('r4 r1 r2');
});

const topOf = (id: string): number =>
  (press(id)?.getBoundingClientRect().top ?? Number.NaN) - (view()?.getBoundingClientRect().top ?? 0);

const fakeTime = (): void => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
  onTestFinished(() => void vi.useRealTimers());
};

describe('new rows at the top of a list', () => {
  const long = Array.from({ length: 100 }, (_, at) => at + 10);
  beforeEach(async () => {
    await userEvent.hover(document.documentElement, { position: { x: 590, y: 690 } });
  });

  test('are in view while the list stands at its start', async () => {
    const screen = await render(inOrder(long));
    const first = topOf('r10');
    for (const rows of [
      [1, ...long],
      [2, 3, 1, ...long],
      // The order changes, and the first row goes away.
      [3, ...long.toReversed(), 2],
    ]) {
      await screen.rerender(inOrder(rows));
      expect(view()?.scrollTop).toBe(0);
      expect(topOf(`r${String(rows[0])}`)).toBe(first);
    }
  });

  test('do not move what a person reads further down', async () => {
    fakeTime();
    const screen = await render(inOrder(long));
    view()?.scrollTo({ top: 520, behavior: 'instant' });
    await wait(300);
    const before = topOf('r22');
    await screen.rerender(inOrder([1, 2, ...long]));
    await wait(300);
    expect(topOf('r22')).toBeCloseTo(before, 0);
    vi.advanceTimersByTime(11_000);
    expect(topOf('r22')).toBeCloseTo(before, 0);
    // Some time after the person went back to the start, the list stays there again.
    view()?.scrollTo({ top: 0, behavior: 'instant' });
    await wait(300);
    vi.advanceTimersByTime(11_000);
    await screen.rerender(inOrder([3, 1, 2, ...long]));
    expect(view()?.scrollTop).toBe(0);
  });

  test('wait while a person uses the list, and come into view after that', async () => {
    fakeTime();
    const screen = await render(inOrder(long));
    press('r12')?.focus();
    const before = topOf('r12');
    await screen.rerender(inOrder([1, ...long]));
    expect(topOf('r12')).toBeCloseTo(before, 0);
    expect(view()?.scrollTop).toBe(52);
    // The event of this scroll comes with the next picture, and it is a use too.
    await wait(100);
    vi.advanceTimersByTime(20_000);
    expect(view()?.scrollTop).toBe(52);
    press('r12')?.blur();
    vi.advanceTimersByTime(11_000);
    await expect.poll(() => view()?.scrollTop).toBe(0);
  });
});

const places = (): number[] =>
  [...document.querySelectorAll('.nd-items-list .nd-items-name, .nd-items-list .nd-items-time')].flatMap(
    (part) => {
      const { x, y, width } = part.getBoundingClientRect();
      return [x, y, width];
    },
  );
test('the toolbar hides the time, moves nothing, and its line of the focus is not cut', async () => {
  await render(
    <Box>
      <Rows
        label="Threads"
        rows={many(6)}
        onOpen={() => undefined}
        actions={() => [{ value: 'done', label: 'Done', icon: <PinIcon />, inRow: true }]}
      />
    </Box>,
  );
  const before = places();
  press('r1')?.focus();
  await userEvent.keyboard('{ArrowDown}{Tab}');
  const button = page.getByRole('button', { name: 'Done' });
  await expect.element(button).toHaveFocus();
  expect(places()).toEqual(before);
  const time = press('r2')?.querySelector('.nd-items-time');
  expect(time && getComputedStyle(time).opacity).toBe('0');
  // No button for the menu, because the row opens it with a right click and with the key for the menu.
  await expect.element(page.getByRole('button', { name: 'More actions' })).not.toBeInTheDocument();
  const box = button.element().getBoundingClientRect();
  const { outlineWidth, outlineOffset } = getComputedStyle(button.element());
  const ring = Number.parseFloat(outlineWidth) + Number.parseFloat(outlineOffset);
  const own = view()?.getBoundingClientRect();
  expect(box.right + ring).toBeLessThan((own?.left ?? 0) + (view()?.clientWidth ?? 0));
  // The buttons cover no letter of the title.
  expect(press('r2')?.querySelector('.nd-items-name')?.getBoundingClientRect().right).toBeLessThanOrEqual(
    box.left,
  );
  await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
  expect(active()).toBe('r2');
});

test('the menu of the toolbar gives the focus back with the keyboard', async () => {
  await render(
    <Box>
      <Rows
        label="Threads"
        rows={many(6)}
        onOpen={() => undefined}
        actions={() => [{ value: 'done', label: 'Done' }]}
      />
    </Box>,
  );
  press('r1')?.focus();
  await userEvent.keyboard('{ArrowDown}{Tab}');
  const more = page.getByRole('button', { name: 'More actions' });
  await expect.element(more).toHaveFocus();
  for (const key of ['{Escape}', '{Enter}']) {
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByRole('menuitem', { name: 'Done' })).toHaveFocus();
    await userEvent.keyboard(key);
    await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
    await expect.element(more).toHaveFocus();
  }
  expect(more.element().closest('li')?.contains(press('r2'))).toBe(true);
});

/** The names of the rows with buttons */
const withTools = (): string[] =>
  [...document.querySelectorAll('.nd-row-tools')].map(
    (one) => one.closest('li')?.querySelector('.nd-items-name')?.textContent ?? '',
  );
test('the row under the pointer has its buttons while the focus is in the ones of a different row', async () => {
  await render(
    <Box>
      <Rows
        label="Threads"
        rows={many(6)}
        onOpen={() => undefined}
        actions={() => [{ value: 'done', label: 'Done' }]}
      />
    </Box>,
  );
  press('r1')?.focus();
  await userEvent.keyboard('{ArrowDown}{Tab}');
  await expect.element(page.getByRole('button', { name: 'More actions' })).toHaveFocus();
  const [first] = withTools();
  const focus = document.activeElement;
  await userEvent.hover(press('r4') ?? document.body);
  await expect.poll(() => withTools().length).toBe(2);
  expect(withTools()[0]).toBe(first);
  expect(document.activeElement).toBe(focus);
  // The keyboard goes on from its own row, and then there is one.
  await userEvent.keyboard('{Shift>}{Tab}{/Shift}{ArrowDown}');
  await expect.poll(() => withTools().length).toBe(1);
  expect(document.activeElement).toBe(press('r3'));
  expect(press('r3')?.closest('li')?.querySelector('.nd-row-tools')).not.toBeNull();
});

test('a tooltip shows a title that is cut, and the words of a sign', async () => {
  const title = 'A title that is much too long for a list with this small width';
  await render(
    <TooltipProvider delay={0}>
      <Box>
        <Rows
          label="Threads"
          rows={[row(1, { title }), row(2, { signs: [{ text: '+2', label: 'Two more' }] })]}
          onOpen={() => undefined}
        />
      </Box>
    </TooltipProvider>,
  );
  await userEvent.hover(page.getByText(title));
  await expect.element(page.getByRole('tooltip')).toHaveTextContent(title);
  await userEvent.hover(page.getByRole('img', { name: 'Two more', includeHidden: true }));
  await expect.element(page.getByRole('tooltip')).toHaveTextContent('Two more');
  await userEvent.hover(page.getByText('Row 2'));
  await expect.element(page.getByRole('tooltip')).not.toBeInTheDocument();
});

test('the list takes a ref, an id and the listeners of a box, and keeps its place in view', async () => {
  const box = createRef<HTMLDivElement>();
  const control = createRef<RowsControl>();
  const onKeyDown = vi.fn();
  await render(
    <Box>
      <Rows
        ref={box}
        id="threads"
        control={control}
        label="Threads"
        rows={many(400)}
        onOpen={() => undefined}
        onKeyDown={onKeyDown}
      />
    </Box>,
  );
  expect(box.current?.id).toBe('threads');
  expect(box.current).toBe(view());
  expect(control.current?.goTo('r300')).toBe(true);
  await expect.poll(() => press('r300')).not.toBeNull();
  expect(control.current?.goTo('nothing')).toBe(false);
  press('r300')?.focus();
  await userEvent.keyboard('{End}');
  await expect.poll(active).toBe('r399');
  const last = press('r399')?.getBoundingClientRect();
  const own = view()?.getBoundingClientRect();
  expect(last?.bottom).toBeLessThanOrEqual(own?.bottom ?? 0);
  expect(onKeyDown).toHaveBeenCalled();
});

test('the menu has groups, second lines, links and submenus, and the row only what is for it', async () => {
  const onAction = vi.fn();
  const control = createRef<RowsControl>();
  await render(
    <Box>
      <Rows
        label="Threads"
        rows={many(4)}
        control={control}
        onOpen={() => undefined}
        actions={() => [
          { value: 'pin', label: 'Pin', icon: <PinIcon />, inRow: true },
          { value: 'page', label: 'Page', icon: <CircleCrossIcon />, inRow: true, href: '#page' },
          { value: 'name', label: 'New name', icon: <CircleCrossIcon />, hint: 'F2', movesFocus: true },
          {
            value: 'move',
            label: 'Move',
            detail: 'To another project',
            group: true,
            items: [
              { value: 'move-a', label: 'Project A' },
              { value: 'move-b', label: 'Project B', group: true },
            ],
          },
        ]}
        onAction={(action, id) => {
          onAction(action, id);
          if (action === 'name') control.current?.rename(id);
        }}
        rename={{ label: 'Name of the thread', onRename: () => undefined }}
      />
    </Box>,
  );
  await userEvent.hover(page.getByText('Row 2'));
  await expect.element(page.getByRole('button', { name: 'Pin' })).toBeVisible();
  await expect.element(page.getByRole('link', { name: 'Page' })).toHaveAttribute('href', '#page');
  await expect.element(page.getByRole('button', { name: 'New name' })).not.toBeInTheDocument();
  await userEvent.click(page.getByText('Row 2'), { button: 'right' });
  await expect.element(page.getByRole('menuitem', { name: 'Page' })).toHaveAttribute('href', '#page');
  expect(page.getByRole('separator').elements()).toHaveLength(1);
  await expectNoFaults();
  await page.getByRole('menuitem', { name: /Move/ }).click();
  await page.getByRole('menuitem', { name: 'Project B' }).click();
  expect(onAction.mock.calls).toEqual([['move-b', 'r2']]);
  await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
  // The action moves the focus to the field, and the menu does not take it back.
  await userEvent.click(page.getByText('Row 2'), { button: 'right' });
  await page.getByRole('menuitem', { name: /New name/ }).click();
  await expect.element(page.getByRole('textbox', { name: 'Name of the thread' })).toHaveFocus();
  await wait(100);
  await expect.element(page.getByRole('textbox', { name: 'Name of the thread' })).toHaveFocus();
});

test('a tooltip with facts is asked only when it opens, and describes the row for the keyboard', async () => {
  const tipOf = vi.fn((id: string) => (id === 'r2' ? null : <b>Facts of {id}</b>));
  await render(
    // Longer than a slow server needs to go from one row to the next
    <TooltipProvider delay={1000}>
      <Box>
        <Rows label="Threads" rows={many(8)} onOpen={() => undefined} tipOf={tipOf} />
      </Box>
    </TooltipProvider>,
  );
  for (const at of [1, 3, 4, 5]) await userEvent.hover(page.getByText(`Row ${String(at)}`));
  await userEvent.hover(document.documentElement, { position: { x: 590, y: 690 } });
  await wait(1100);
  expect(tipOf).not.toHaveBeenCalled();
  await userEvent.hover(page.getByText('Row 3'));
  await expect.element(page.getByRole('tooltip'), { timeout: 5000 }).toHaveTextContent('Facts of r3');
  await userEvent.hover(document.documentElement, { position: { x: 590, y: 690 } });
  await expect.element(page.getByRole('tooltip')).not.toBeInTheDocument();
  expect(press('r3')?.hasAttribute('aria-describedby')).toBe(false);
  await userEvent.keyboard('{Tab}{ArrowDown}');
  await expect
    .element(page.getByRole('button', { name: /^Row 1 / }))
    .toHaveAccessibleDescription('Facts of r1');
  // No facts, and no text that is cut
  await userEvent.keyboard('{ArrowDown}');
  await expect.element(page.getByRole('tooltip')).not.toBeInTheDocument();
  expect(press('r1')?.hasAttribute('aria-describedby')).toBe(false);
  expect(press('r2')?.hasAttribute('aria-describedby')).toBe(false);
}, 15_000);

test('with onFold, only the data opens and closes', async () => {
  const onFold = vi.fn();
  const folded = (open: boolean): ReactElement => (
    <Box>
      <Rows
        label="Threads"
        sections={[{ id: 'r1', title: 'All', folds: true, open, rows: [row(1, { rows: [row(2)], open })] }]}
        onOpen={() => undefined}
        onFold={onFold}
      />
    </Box>
  );
  const { rerender } = await render(folded(true));
  await page.getByRole('button', { name: 'All' }).click();
  press('r1')?.focus();
  await userEvent.keyboard('{ArrowLeft}{ArrowRight}');
  // The title and the row have the same id here.
  expect(onFold.mock.calls).toEqual([
    ['r1', false, 'section'],
    ['r1', false, 'row'],
  ]);
  expect(press('r2')).not.toBeNull();
  await rerender(folded(false));
  expect(press('r1')).toBeNull();
  await page.getByRole('button', { name: 'All' }).click();
  expect(onFold).toHaveBeenLastCalledWith('r1', true, 'section');
  expect(press('r1')).toBeNull();
});

const short = (count: number): ReactElement => (
  <Box>
    <Rows fits className="rows-limit" label="Threads" rows={many(count)} onOpen={() => undefined} />
  </Box>
);
test('a list that fits is as high as its rows, up to its limit', async () => {
  const { rerender } = await render(short(3));
  await expect.poll(() => view()?.offsetHeight).toBe(3 * 52 + 14);
  expect(view()?.scrollHeight).toBe(view()?.clientHeight);
  await rerender(short(500));
  await expect.poll(() => view()?.offsetHeight).toBe(300);
  expect(view()?.scrollHeight).toBe(500 * 52 + 14);
  await expect.poll(() => document.querySelectorAll('.nd-items-row').length).toBeLessThan(80);
  view()?.scrollTo(0, 1e6);
  await expect.poll(() => press('r499')).not.toBeNull();
  await rerender(short(2));
  await expect.poll(() => view()?.offsetHeight).toBe(2 * 52 + 14);
});
