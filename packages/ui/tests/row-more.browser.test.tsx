import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, onTestFinished, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { CloseIcon, Dot, Progress, Row, RowList, type RowProps } from '../src/index.ts';
import { finger, small } from './finger.ts';
import { movement } from './popups.tsx';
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

interface Part {
  name: string;
  box: DOMRect;
}

const row = (): HTMLElement => {
  const element = document.querySelector<HTMLElement>('.nd-row');
  if (!element) throw new Error('No row');
  return element;
};
/** What a person sees in the row. The small space of a button around its mark is not in it. */
function seen(): Part[] {
  const all = row().querySelectorAll(
    '.nd-row-title, .nd-row-detail, .nd-row-end, .nd-row-arrow svg, .nd-row-toggle svg, .nd-row-actions svg, .nd-row-more > button',
  );
  const parts: Part[] = [];
  for (const element of all) {
    const holder = element.closest('.nd-row-end') ?? element.closest('.nd-row-actions') ?? element;
    if (getComputedStyle(holder).opacity === '0') continue;
    let box = element.getBoundingClientRect();
    // The words alone, without the place that an end keeps for the actions, and without the space in a button
    if (element.matches('.nd-row-end, button')) {
      const text = [...element.childNodes].find((node) => node instanceof Text);
      if (!text) continue;
      const range = document.createRange();
      range.selectNodeContents(text);
      box = range.getBoundingClientRect();
    }
    const place = element.closest('.nd-row-arrow, .nd-row-toggle, .nd-row-actions, .nd-row-more') ?? element;
    parts.push({ name: place.className, box });
  }
  return parts;
}

function crossed(parts: Part[]): string[] {
  return parts.flatMap(({ name, box }, at) =>
    parts
      .slice(at + 1)
      .filter(
        ({ box: other }) =>
          Math.min(box.right, other.right) - Math.max(box.left, other.left) > 0.5 &&
          Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top) > 4,
      )
      .map((other) => `${name} / ${other.name}`),
  );
}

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
    const rest = seen();
    expect(crossed(rest)).toEqual([]);
    await userEvent.hover(row(), { position: { x: 60, y: 8 } });
    await expect
      .poll(() => getComputedStyle(row().querySelector('.nd-row-actions') ?? row()).opacity)
      .toBe('1');
    const after = seen();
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
        expect(crossed(seen())).toEqual([]);
        await userEvent.hover(row(), { position: { x: 40, y: 8 } });
        await expect.poll(() => row().querySelectorAll('.nd-row-actions > *').length).toBe(count);
        expect(crossed(seen())).toEqual([]);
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
    expect(crossed(seen())).toEqual([]);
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
    expect(crossed(seen())).toEqual([]);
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
