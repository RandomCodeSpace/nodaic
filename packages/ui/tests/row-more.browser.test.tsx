import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { CloseIcon, Dot, Progress, Row, RowList, type RowProps } from '../src/index.ts';
import { finger, small } from './finger.ts';
import { movement } from './popups.tsx';
import { crossed, crossedAreas, kinds as all, Rows, seen, type Kind } from './row-kinds.tsx';
import { expectNoFaults, setLook } from './setup.ts';

const chromium = navigator.userAgent.includes('Chrome');
const nothing = (): void => undefined;
const actions = (count: number) =>
  ['Copy', 'Move', 'Share', 'Remove']
    .slice(0, count)
    .map((label) => ({ label, icon: <CloseIcon />, onClick: nothing }));
const fold = { expanded: false, onExpandedChange: nothing, foldLabel: 'Fold' };

const kinds: Record<string, Record<string, unknown>> = {
  'one line': {},
  'an end': { end: '2 h' },
  'two lines': { detail: 'Ada, Grace' },
  'all ends': { detail: 'Ada', detailEnd: 'Done', end: '2 h' },
  'a part below': { detail: 'Ada', below: <Progress label="Work" value={40} /> },
  center: { detail: 'Ada', end: '2 h', center: true },
  'a fold at the end': { ...fold, foldPlace: 'end', end: '2 h' },
  'a fold at the end, two lines': { ...fold, foldPlace: 'end', detail: 'Ada', detailEnd: 'Done', end: '2 h' },
  'a fold at the start': { ...fold, detail: 'Ada' },
  'a level and a mark': { level: 2, mark: <Dot tone="success" />, end: '2 h' },
  'an arrow': { arrow: true, end: '2 h' },
};

function One(props: Record<string, unknown>): ReactElement {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a part of the properties
  const rest = {
    onClick: nothing,
    more: { text: '+3', label: '+3 people' },
    actions: actions(2),
    ...props,
  } as unknown as RowProps;
  return (
    <div ref={(element) => element?.style.setProperty('width', '240px')}>
      <RowList label="Runs">
        <Row {...rest}>Review of the complete plan</Row>
      </RowList>
    </div>
  );
}

const row = (): HTMLElement => {
  const element = document.querySelector<HTMLElement>('.nd-row');
  if (!element) throw new Error('No row');
  return element;
};
const buttons = (): DOMRect[] =>
  [...row().querySelectorAll('.nd-row-actions > *, .nd-row-more > button')].map((button) =>
    button.getBoundingClientRect(),
  );

beforeEach(async () => {
  setLook('paper', 'light');
  movement('0s');
  await page.viewport(600, 500);
  await userEvent.hover(document.documentElement, { position: { x: 590, y: 490 } });
});
afterEach(() => {
  movement('');
  document.documentElement.removeAttribute('dir');
});

describe('a row with `more` and actions, with a mouse', () => {
  const cases = Object.entries(kinds).flatMap(([name, props]) => [
    [name, props] as const,
    [`${name}, always`, { ...props, actionsShow: 'always' }] as const,
  ]);

  test.each(cases)('%s: each part has its place, and nothing moves', async (_, props) => {
    await render(<One {...props} />);
    const rest = seen(row());
    expect(crossed(rest)).toEqual([]);
    await userEvent.hover(row(), { position: { x: 60, y: 8 } });
    await expect
      .poll(() => getComputedStyle(row().querySelector('.nd-row-actions') ?? row()).opacity)
      .toBe('1');
    const after = seen(row());
    expect(crossed(after)).toEqual([]);
    for (const { name, box } of after) {
      const before = rest.find((part) => part.name === name && part.box.left === box.left);
      if (rest.some((part) => part.name === name)) expect(before?.box.top).toBe(box.top);
    }
    // The last button is `more`. On one line it is after the actions, and with two lines it is below them.
    const places = buttons();
    const more = places.at(-1);
    const action = places.at(-2);
    if (!more || !action) throw new Error('No buttons');
    expect(more.left >= action.right - 0.5 || more.top >= action.top + 8).toBe(true);
    expect(more.right).toBeLessThanOrEqual(row().getBoundingClientRect().right);
    const title = row().querySelector('.nd-row-title')?.getBoundingClientRect();
    expect(title?.width).toBeGreaterThan(30);
  });

  test.each(['tiny', 'small', 'medium', 'large'])('%s, with one to four actions', async (size) => {
    for (const count of [1, 2, 3, 4])
      for (const kind of [{ end: '2 h' }, { end: '2 h', detail: 'Ada', detailEnd: 'Done' }]) {
        const { unmount } = await render(<One size={size} actions={actions(count)} {...kind} />);
        const { height } = row().getBoundingClientRect();
        expect(crossed(seen(row()))).toEqual([]);
        await userEvent.hover(row(), { position: { x: 40, y: 8 } });
        await expect.poll(() => row().querySelectorAll('.nd-row-actions > *').length).toBe(count);
        expect(crossed(seen(row()))).toEqual([]);
        expect(row().getBoundingClientRect().height).toBe(height);
        await unmount();
      }
  });

  test('from right to left, `more` is at the left end', async () => {
    document.documentElement.dir = 'rtl';
    await render(<One end="2 h" />);
    await userEvent.hover(row(), { position: { x: 180, y: 8 } });
    const [first, second, more] = buttons();
    if (!first || !second || !more) throw new Error('No buttons');
    expect(more.right).toBeLessThanOrEqual(second.left + 0.5);
    expect(second.right).toBeLessThanOrEqual(first.left + 0.5);
    expect(crossed(seen(row()))).toEqual([]);
    await expectNoFaults();
  });

  test('while the name changes, the actions keep their place', async () => {
    const rename = { label: 'Name', value: 'plan', open: false, onOpen: nothing, onDone: nothing };
    const { rerender } = await render(<One rename={rename} />);
    const before = buttons();
    await rerender(<One rename={{ ...rename, open: true }} />);
    expect(buttons()).toEqual(before);
    await expect.element(page.getByRole('button', { name: '+3 people' })).not.toBeInTheDocument();
    await expect.element(page.getByRole('textbox', { name: 'Name' })).toHaveFocus();
  });
});

describe.runIf(chromium)('a row with `more` and actions, with a finger', () => {
  const cases = Object.entries(kinds).flatMap(([name, props]) =>
    [1, 2, 3, 4].map((count) => [name, count, props] as const),
  );

  test('a deep level still has room for `more`', async () => {
    await finger(true);
    onTestFinished(() => finger(false));
    await render(<One level={7} actions={actions(2)} />);
    expect(buttons().at(-1)?.right).toBeLessThanOrEqual(row().getBoundingClientRect().right);
    expect(small()).toEqual([]);
  });

  test.each(cases)('%s, %i actions: 44 px for each', async (_, count, props) => {
    await finger(true);
    onTestFinished(() => finger(false));
    await render(<One {...props} actions={actions(count)} actionsShow="always" />);
    expect(small()).toEqual([]);
    expect(crossed(seen(row()))).toEqual([]);
    // The middles are 44 px away from each other, so no area lies over a different one.
    const middles = buttons().map(({ left, top, width, height }) => [left + width / 2, top + height / 2]);
    for (const [at, [x = 0, y = 0]] of middles.entries())
      for (const [left = 0, top = 0] of middles.slice(at + 1))
        expect(Math.max(Math.abs(x - left), Math.abs(y - top))).toBeGreaterThanOrEqual(43.5);
    const { right, bottom, top } = row().getBoundingClientRect();
    for (const box of buttons()) {
      expect(box.right).toBeLessThanOrEqual(right);
      expect(box.bottom).toBeLessThanOrEqual(bottom);
      expect(box.top).toBeGreaterThanOrEqual(top);
    }
    expect(row().querySelector('.nd-row-title')?.getBoundingClientRect().width).toBeGreaterThan(12);
  });
});

const folds = ['', 'fold start', 'fold end', 'whole fold start', 'whole fold end'];
const foldOf = ({ name }: Kind): string => name.split(', ').find((part) => folds.includes(part)) ?? '';
const groups = folds.map((one) => [one || 'no fold', all.filter((kind) => foldOf(kind) === one)] as const);
const rows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.nd-row')];

const faults = (of: readonly Kind[], look: (row: HTMLElement) => string[]): string[] =>
  rows().flatMap((element, at) => look(element).map((fault) => `${of[at]?.name ?? ''}: ${fault}`));
const draw = async (of: readonly Kind[], width: string, always = false): Promise<void> => {
  await render(
    <div ref={(element) => element?.style.setProperty('width', width)}>
      <Rows of={of} {...(always ? { actionsShow: 'always' } : {})} />
    </div>,
  );
  expect(rows()).toHaveLength(384);
};

describe('all combinations of the parts of a row', () => {
  test.each(groups)('%s, with a mouse: nothing lies on something else', async (_, of) => {
    await draw(of, '240px');
    expect(faults(of, (element) => crossed(seen(element)))).toEqual([]);
    // After a key, the focus shows the actions as the mouse does.
    await userEvent.keyboard('{Shift}');
    let shown = 0;
    expect(
      faults(of, (element) => {
        element.querySelector<HTMLElement>('.nd-row-main')?.focus();
        const parts = seen(element);
        if (parts.some(({ name }) => name === 'nd-row-actions')) shown += 1;
        return crossed(parts);
      }),
    ).toEqual([]);
    // Two of three rows have actions.
    expect(shown).toBe(256);
  });

  test.each(groups)('%s, with actions that always show', async (_, of) => {
    await draw(of, '240px', true);
    expect(faults(of, (element) => crossed(seen(element)))).toEqual([]);
  });

  test.runIf(chromium).each(groups)('%s, with a finger', async (_, of) => {
    await finger(true);
    onTestFinished(() => finger(false));
    await draw(of, '240px');
    expect(faults(of, (element) => [...crossed(seen(element)), ...crossedAreas(element)])).toEqual([]);
    // All parts are in the row.
    expect(
      faults(of, (element) => {
        const { left, right } = element.getBoundingClientRect();
        const boxes = [...element.children].map((part) => part.getBoundingClientRect());
        return boxes
          .filter((box) => box.left < left - 1 || box.right > right + 1)
          .map(({ right: at }) => String(at));
      }),
    ).toEqual([]);
  });
});

test('a press on the arrow after the buttons is a press on the row', async () => {
  const press = vi.fn<() => void>();
  await render(<One arrow onClick={press} />);
  const arrow = row().querySelector('.nd-row-arrow')?.getBoundingClientRect();
  const main = row().querySelector('.nd-row-main');
  if (!arrow || !main) throw new Error('No arrow');
  expect(arrow.left).toBeGreaterThan(buttons().at(-1)?.right ?? Infinity);
  expect(document.elementFromPoint(arrow.left + 5, arrow.top + 5)).toBe(main);
  const { left, top } = row().getBoundingClientRect();
  await userEvent.click(row(), { position: { x: arrow.left + 5 - left, y: arrow.top + 5 - top } });
  expect(press).toHaveBeenCalledOnce();
});
