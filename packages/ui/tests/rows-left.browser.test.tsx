import { createRef, StrictMode, useRef, useState, type ReactElement, type RefObject } from 'react';
import { beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { DoubleCheckIcon, Rows, type RowItem, type RowSection, type RowsControl } from '../src/index.ts';
import './rows.css';
import { expectNoFaults, setLook } from './setup.ts';

const row = (at: number, more: Partial<RowItem> = {}): RowItem => ({
  id: `r${String(at)}`,
  title: `Row ${String(at)}`,
  detail: `project ${String(at % 5)}`,
  ...more,
});
const many = (count: number): RowItem[] => Array.from({ length: count }, (_, at) => row(at));
const li = (name: string): HTMLElement => {
  const found = [...document.querySelectorAll<HTMLElement>('.nd-items-row')].find(
    (one) => one.querySelector('.nd-items-name')?.textContent === name,
  );
  if (!found) throw new Error(`No ${name}`);
  return found;
};
const topOf = (name: string): number => li(name).getBoundingClientRect().top;
const undo = (name: string): HTMLElement | null => li(name).querySelector<HTMLElement>('[data-act=undo]');
const isGone = (name: string): boolean => undo(name) !== null;
const names = (): (string | null | undefined)[] =>
  [...document.querySelectorAll('.nd-items-name')].map(({ textContent }) => textContent);

/** An application that settles a thread at once. */
function Threads({
  control,
  start = many(8),
  moves = false,
}: {
  control?: RefObject<RowsControl | null>;
  start?: readonly RowItem[];
  /** A settled row goes to a section of its own. */
  moves?: boolean;
}): ReactElement {
  const local = useRef<RowsControl>(null);
  const own = control ?? local;
  const [settled, setSettled] = useState<readonly string[]>([]);
  const isSettled = ({ id }: RowItem): boolean => settled.includes(id);
  const settle = (id: string): void => {
    setSettled((all) => [...all, id]);
    own.current?.leave(id, {
      text: 'Settled',
      icon: <DoubleCheckIcon />,
      onUndo: () => setSettled((all) => all.filter((one) => one !== id)),
    });
  };
  const open: RowSection = { id: 'open', title: 'Open', rows: start.filter((one) => !isSettled(one)) };
  const rest: RowSection = { id: 'settled', title: 'Settled', rows: start.filter(isSettled) };
  return (
    <StrictMode>
      <div className="rows-box">
        <Rows
          label="Threads"
          sections={moves ? [open, rest] : [open]}
          control={own}
          onOpen={() => undefined}
          actions={() => [{ value: 'settle', label: 'Settle', icon: <DoubleCheckIcon />, inRow: true }]}
          onAction={(_, id) => settle(id)}
        />
      </div>
      <button type="button">After</button>
    </StrictMode>
  );
}

/** An application that puts a row at a different place when it comes back. */
function Moves({ to, onOpen }: { to: string; onOpen: (id: string) => void }): ReactElement {
  const control = useRef<RowsControl>(null);
  const [state, setState] = useState<{ gone?: string; moved?: string }>({});
  const own = many(30).filter(({ id }) => id !== state.gone && id !== state.moved);
  const moved = many(30).filter(({ id }) => id === state.moved);
  const rows = to === 'start' ? [...moved, ...own] : to === 'end' ? [...own, ...moved] : own;
  return (
    <div className="rows-box">
      <Rows
        label="Threads"
        sections={[
          { id: 'open', title: '', rows },
          { id: 'closed', title: 'Closed', folds: true, open: false, rows: to === 'closed' ? moved : [] },
        ].slice(0, to === 'closed' ? 2 : 1)}
        control={control}
        onOpen={onOpen}
        actions={() => [{ value: 'settle', label: 'Settle', icon: <DoubleCheckIcon />, inRow: true }]}
        onAction={(_, id) => {
          setState({ gone: id });
          control.current?.leave(id, { text: 'Settled', onUndo: () => setState({ moved: id }) });
        }}
      />
    </div>
  );
}

function withClock(): void {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  onTestFinished(() => void vi.useRealTimers());
}
/** The toolbar comes to a pointer that rests. */
async function restOn(name: string): Promise<void> {
  await userEvent.hover(li(name));
  await vi.advanceTimersByTimeAsync(100);
}
const leaveList = (): Promise<void> => userEvent.hover(page.getByRole('button', { name: 'After' }));

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(600, 700);
});

describe('a row that leaves the list', () => {
  // It must be the first test, because the part stays in the page.
  test('has its place also if its part of the code is not here yet', async () => {
    const control = createRef<RowsControl>();
    const list = (rows: readonly RowItem[]): ReactElement => (
      <div className="rows-box">
        <Rows label="Threads" rows={rows} control={control} />
      </div>
    );
    const screen = await render(list(many(4)));
    expect(control.current?.leave('no row', { text: 'Settled', onUndo: () => undefined })).toBe(false);
    expect(control.current?.leave('r2', { text: 'Settled', onUndo: () => undefined })).toBe(true);
    await screen.rerender(list(many(4).filter(({ id }) => id !== 'r2')));
    await expect.poll(names).toEqual(['Row 0', 'Row 1', 'Row 2', 'Row 3']);
    expect(isGone('Row 2')).toBe(true);
  });

  test('keeps its place and its height, and Undo brings it back with the focus', async () => {
    await render(<Threads />);
    const before = names().map((name) => topOf(name ?? ''));
    await userEvent.hover(li('Row 3'));
    await page.getByRole('button', { name: 'Settle', exact: true }).click();
    expect(isGone('Row 3')).toBe(true);
    expect(li('Row 3').textContent).toContain('Settled');
    expect(names().map((name) => topOf(name ?? ''))).toEqual(before);
    const button = page.getByRole('button', { name: 'Undo: Row 3, Settled' });
    await expect.element(button).toHaveFocus();
    await expectNoFaults();
    // A second row
    await userEvent.hover(li('Row 4'));
    await page.getByRole('button', { name: 'Settle', exact: true }).click();
    expect([isGone('Row 3'), isGone('Row 4')]).toEqual([true, true]);
    expect(names().map((name) => topOf(name ?? ''))).toEqual(before);
    await button.click();
    expect(isGone('Row 3')).toBe(false);
    expect(document.activeElement).toBe(li('Row 3').querySelector('.nd-items-press'));
    expect(names().map((name) => topOf(name ?? ''))).toEqual(before);
    expect(names().slice(2, 5)).toEqual(['Row 2', 'Row 3', 'Row 4']);
    // It is where the person looks, so it needs no light.
    expect(li('Row 3').hasAttribute('data-nd-flash')).toBe(false);
  });

  test('goes after 8 seconds, but not while the pointer is in the list', async () => {
    withClock();
    await render(<Threads />);
    for (const name of ['Row 2', 'Row 5']) {
      await restOn(name);
      await page.getByRole('button', { name: 'Settle', exact: true }).click();
    }
    await vi.advanceTimersByTimeAsync(20_000);
    expect([isGone('Row 2'), isGone('Row 5')]).toEqual([true, true]);
    await leaveList();
    await vi.advanceTimersByTimeAsync(100);
    expect(names()).toEqual(['Row 0', 'Row 1', 'Row 3', 'Row 4', 'Row 6', 'Row 7']);
    await restOn('Row 3');
    await page.getByRole('button', { name: 'Settle', exact: true }).click();
    await leaveList();
    await vi.advanceTimersByTimeAsync(5000);
    expect(isGone('Row 3')).toBe(true);
    await vi.advanceTimersByTimeAsync(4000);
    await vi.advanceTimersByTimeAsync(100);
    expect(names()).not.toContain('Row 3');
  });

  test('stays while a person is on Undo with the keyboard, and the focus is never lost', async () => {
    withClock();
    await render(<Threads />);
    await leaveList();
    li('Row 1').querySelector<HTMLElement>('.nd-items-press')?.focus();
    await userEvent.keyboard('{Shift>}{F10}{/Shift}{Enter}');
    expect(document.activeElement).toBe(undo('Row 1'));
    await vi.advanceTimersByTimeAsync(30_000);
    expect(isGone('Row 1')).toBe(true);
    // It is a row for the arrow keys too.
    await userEvent.keyboard('{ArrowDown}');
    await vi.advanceTimersByTimeAsync(100);
    expect(names()).not.toContain('Row 1');
    expect(document.activeElement).toBe(li('Row 2').querySelector('.nd-items-press'));
  });

  test('its own row can be in a different section at the same time', async () => {
    const control = createRef<RowsControl>();
    await render(<Threads moves control={control} />);
    await userEvent.hover(li('Row 0'));
    await page.getByRole('button', { name: 'Settle', exact: true }).click();
    expect(names().filter((name) => name === 'Row 0')).toHaveLength(2);
    expect(names()[0]).toBe('Row 0');
    await page.getByRole('button', { name: 'Undo: Row 0, Settled' }).click();
    expect(names().filter((name) => name === 'Row 0')).toHaveLength(1);
    expect(isGone('Row 0')).toBe(false);
    expect(control.current?.leave('no row', { text: 'Settled', onUndo: () => undefined })).toBe(false);
  });

  test('has the focus also if it comes back later and at a different place', async () => {
    const control = createRef<RowsControl>();
    const list = (settled: readonly RowItem[], pinned: readonly RowItem[]): ReactElement => (
      <div className="rows-box">
        <Rows
          label="Threads"
          sections={[
            { id: 'pinned', title: 'Pinned', rows: [row(9), ...pinned] },
            {
              id: 'open',
              title: 'Open',
              rows: settled.length + pinned.length > 0 ? [row(1)] : [row(0), row(1)],
            },
            { id: 'settled', title: 'Settled', rows: settled },
          ]}
          control={control}
        />
      </div>
    );
    const screen = await render(list([], []));
    const calls: string[] = [];
    const leave = { text: 'Settled', onUndo: () => calls.push('undo'), onEnd: () => calls.push('end') };
    expect(control.current?.leave('r0', leave)).toBe(true);
    await screen.rerender(list([row(0)], []));
    const button = page.getByRole('button', { name: 'Undo: Row 0, Settled' });
    await button.click();
    // The application did not answer yet, so the row is still where it went.
    await screen.rerender(list([row(0)], []));
    await expect.element(button).toHaveFocus();
    await screen.rerender(list([], [row(0)]));
    await expect.poll(names).toEqual(['Row 9', 'Row 0', 'Row 1']);
    expect(document.activeElement).toBe(li('Row 0').querySelector('.nd-items-press'));
    expect(calls).toEqual(['undo']);
  });

  test.each([
    ['start', 'mouse'],
    ['end', 'mouse'],
    ['start', 'keyboard'],
    ['end', 'keyboard'],
  ])('comes into view with the focus at a different place: the %s, by %s', async (where, by) => {
    const opened = vi.fn<(id: string) => void>();
    await render(<Moves to={where} onOpen={opened} />);
    const list = document.querySelector<HTMLElement>('.nd-items');
    if (!list) throw new Error('No list');
    list.scrollTop = 500;
    await expect.poll(() => names().includes('Row 12')).toBe(true);
    await userEvent.hover(li('Row 12'));
    await page.getByRole('button', { name: 'Settle', exact: true }).click();
    const button = undo('Row 12');
    if (!button) throw new Error('No Undo');
    if (by === 'mouse') await userEvent.dblClick(button);
    else {
      expect(document.activeElement).toBe(button);
      await userEvent.keyboard('{Enter}');
    }
    await expect.poll(() => document.activeElement).toBe(li('Row 12').querySelector('.nd-items-press'));
    const [own, view] = [li('Row 12'), list].map((one) => one.getBoundingClientRect());
    expect(own?.top).toBeGreaterThanOrEqual(view?.top ?? Infinity);
    expect(own?.bottom).toBeLessThanOrEqual(view?.bottom ?? 0);
    expect(li('Row 12').hasAttribute('data-nd-flash')).toBe(true);
    expect(names().at(where === 'start' ? 0 : -1)).toBe('Row 12');
    // The second click of the mouse did not open the row that came below it.
    expect(opened).not.toHaveBeenCalled();
    await expectNoFaults();
  });

  test('in a closed section, the next row gets the focus', async () => {
    await render(<Moves to="closed" onOpen={() => undefined} />);
    await userEvent.hover(li('Row 3'));
    await page.getByRole('button', { name: 'Settle', exact: true }).click();
    await userEvent.keyboard('{Enter}');
    await expect.poll(() => names().includes('Row 3')).toBe(false);
    expect(document.activeElement).toBe(li('Row 4').querySelector('.nd-items-press'));
  });

  test('says when its place goes away', async () => {
    withClock();
    const control = createRef<RowsControl>();
    const list = (rows: readonly RowItem[]): ReactElement => (
      <>
        <div className="rows-box">
          <Rows label="Threads" rows={rows} control={control} />
        </div>
        <button type="button">After</button>
      </>
    );
    const screen = await render(list(many(3)));
    await leaveList();
    const [onUndo, onEnd] = [vi.fn<() => void>(), vi.fn<() => void>()];
    control.current?.leave('r1', { text: 'Settled', onUndo, onEnd });
    await screen.rerender(list([row(0), row(2)]));
    await vi.advanceTimersByTimeAsync(7000);
    expect(onEnd).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2000);
    await expect.poll(names).toEqual(['Row 0', 'Row 2']);
    expect([onUndo.mock.calls.length, onEnd.mock.calls.length]).toEqual([0, 1]);
  });

  test('a row of one line, and the last row of a section', async () => {
    await render(<Threads start={[row(0, { detail: undefined }), row(1)]} />);
    const [first, second] = [topOf('Row 0'), topOf('Row 1')];
    for (const name of ['Row 0', 'Row 1']) {
      await userEvent.hover(li(name));
      await page.getByRole('button', { name: 'Settle', exact: true }).click();
    }
    expect([topOf('Row 0'), topOf('Row 1')]).toEqual([first, second]);
    expect(li('Row 0').getBoundingClientRect().height).toBe(32);
    expect(li('Row 1').getBoundingClientRect().height).toBe(52);
    await expectNoFaults();
  });
});
