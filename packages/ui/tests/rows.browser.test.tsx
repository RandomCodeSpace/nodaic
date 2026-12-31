import { createRef, type ReactElement } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  CircleCheckIcon,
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
  detail: [
    { text: `project ${String(at % 5)}` },
    ...(at % 7 ? [] : [{ text: 'Failed', tone: 'danger' as const }]),
  ],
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
  // Its press, the title, the second line and the time. A state is one more.
  expect(elements('r1')).toBe(4);
  expect(elements('r7')).toBe(5);
  expect(view()?.scrollHeight).toBe(3000 * 52 + 16);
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
          { value: 'pin', label: 'Pin', icon: <PinIcon /> },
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

test('an empty list says so', async () => {
  await render(
    <Box>
      <Rows label="Threads" rows={[]} empty="No threads yet." />
    </Box>,
  );
  await expect.element(page.getByText('No threads yet.')).toBeVisible();
});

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
        rows: [row(4, { detail: undefined }), row(5)],
        meter: { states: [{ value: 'done', label: 'done', tone: 'success' }], items: ['done', 'done'] },
      }),
      row(6, { rows: [row(8)] }),
      row(9, {
        tile: { text: 'N', series: 2 },
        mark: { icon: <CircleCheckIcon />, label: 'Works' },
        note: 'a note',
        fresh: 'Not read',
        signs: [
          { icon: <CircleCrossIcon />, label: 'Draft' },
          { text: '+2', label: 'Two more' },
        ],
        detail: [
          { text: 'A name of a project that is much too long for a list of this width' },
          { text: 'Runs', live: true },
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
    expect(['r1', 'r2', 'r3', 'r4', 'r5', 'r9'].map((id) => height(press(id)))).toEqual([
      52, 32, 62, 32, 52, 52,
    ]);
    // Tray: 4 around, title, rows, 10 after it. Title. Card with space on both sides, card after it, row.
    expect([...document.querySelectorAll('.nd-items-list > li')].map(height)).toEqual([
      8 + 28 + 52 + 32 + 10,
      28,
      8 + 62 + 32 + 52 + 12,
      8 + 52 + 52 + 6,
      52,
    ]);
    // Only what has no tone is cut.
    const [name, state] = [...(press('r9')?.querySelectorAll<HTMLElement>('.nd-items-part') ?? [])];
    expect(name && name.scrollWidth > name.clientWidth).toBe(true);
    expect(state && state.scrollWidth <= state.clientWidth).toBe(true);
    expect(state?.getBoundingClientRect().top).toBe(name?.getBoundingClientRect().top);
    await expectNoFaults();
  },
);

test('a screen reader hears the title, the state and the time', async () => {
  await render(
    <Box>
      <Rows label="Threads" sections={kinds} onOpen={() => undefined} />
    </Box>,
  );
  await expect
    .element(
      page.getByRole('button', { name: /^Works Row 9 a note A name .* Runs Not read Draft Two more \d+m$/ }),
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
  expect(paintPieces(press('r1')?.closest('li'))).toBe(2);
  expect(paintPieces(press('r9')?.closest('li'))).toBe(3);
});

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
        actions={() => [{ value: 'done', label: 'Done', icon: <PinIcon /> }]}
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
