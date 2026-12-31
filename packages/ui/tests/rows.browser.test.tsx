import { type ReactElement } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  CircleCheckIcon,
  CircleCrossIcon,
  PinIcon,
  Rows,
  type RowItem,
  type RowSection,
} from '../src/index.ts';
import './rows.css';
import { expectNoFaults, setLook } from './setup.ts';

const row = (at: number, more: Partial<RowItem> = {}): RowItem => ({
  id: `r${String(at)}`,
  title: `Row ${String(at)}`,
  detail: [
    { text: at % 7 ? 'Works' : 'Failed', tone: at % 7 ? 'info' : 'danger' },
    { text: `project ${String(at % 5)}` },
  ],
  mark:
    at % 7
      ? { icon: <CircleCheckIcon />, label: 'Works' }
      : { icon: <CircleCrossIcon />, label: 'Failed', tone: 'danger' },
  end: `${String(at)}m`,
  ...more,
});
const many = (count: number): RowItem[] => Array.from({ length: count }, (_, at) => row(at));
const press = (id: string): HTMLElement | null => document.querySelector(`[data-key="${id}"]`);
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
  // The row, its button, the mark with its icon, the name, the end, the detail with two parts.
  expect(press('r1')?.closest('li')?.querySelectorAll('*').length).toBeLessThanOrEqual(8);
  expect(view()?.scrollHeight).toBeCloseTo(3000 * 42, -2);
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
  const height = second.offsetHeight;
  await userEvent.hover(second);
  await expect.element(page.getByRole('button', { name: 'Pin' })).toBeVisible();
  expect(second.offsetHeight).toBe(height);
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

test('an empty list says so, and one line gives rows of 28 pixels', async () => {
  const screen = await render(
    <Box>
      <Rows label="Threads" rows={[]} empty="No threads yet." />
    </Box>,
  );
  await expect.element(page.getByText('No threads yet.')).toBeVisible();
  await screen.rerender(
    <Box>
      <Rows label="Threads" rows={many(5)} lines={1} onOpen={() => undefined} />
    </Box>,
  );
  await expect.poll(() => press('r1')?.closest('li')?.offsetHeight).toBe(28);
});
