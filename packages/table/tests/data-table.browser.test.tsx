import { BackProvider, FileLink } from '@nodaic/ui';
import { createRef, useMemo, useState, cloneElement, type ReactElement } from 'react';
import { afterEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { DataTable, type DataColumn, type DataTableProps } from '../src/index.ts';
import { base, columns, many, parts, people, type Person } from './examples.tsx';
import { expectNoFaults, setLook } from './setup.ts';

const looks = [
  ['paper', 'light'],
  ['paper', 'dark'],
  ['transit', 'light'],
  ['transit', 'dark'],
] as const;

afterEach(async () => {
  await page.viewport(1000, 700);
  document.documentElement.removeAttribute('dir');
});

/** The first column with data. The column before it opens a row, and can be hidden. */
const firstHead = 'thead th[aria-labelledby]';

/** The names in the rows that are on the page, from top to bottom. */
function names(): string[] {
  return [...document.querySelectorAll('tbody th')].map((cell) => cell.textContent);
}

function widths(): number[] {
  return [...document.querySelectorAll<HTMLElement>('thead th')].map((cell) => cell.offsetWidth);
}

async function sees(selector: string, text: string): Promise<void> {
  await expect.poll(() => find(selector).textContent).toContain(text);
}

function find(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
}

describe.each(looks)('%s %s', (look, scheme) => {
  test.each(Object.entries(parts))('%s has no accessibility fault', async (_, part) => {
    setLook(look, scheme);
    await render(part);
    await expectNoFaults();
  });

  test('the filters, the menu and an open row have no accessibility fault', async () => {
    setLook(look, scheme);
    const screen = await render(parts['a long list'] ?? null);
    await screen.getByRole('button', { name: 'Details of Ada' }).click();
    await screen.getByRole('button', { name: 'Filters' }).click();
    await expect.element(screen.getByRole('dialog', { name: 'Filters' })).toBeVisible();
    await expectNoFaults();
    await userEvent.keyboard('{Escape}');
    await screen.getByRole('button', { name: 'Actions for Ada' }).click();
    await expect.element(screen.getByRole('menuitem', { name: 'Delete' })).toBeVisible();
    await expectNoFaults(find('[role=menu]'));
  });
});

test('gives its table to a ref', async () => {
  const target = createRef<HTMLTableElement>();
  await render(cloneElement(parts['pages'] ?? <table />, { ref: target }));
  expect(target.current).toBeInstanceOf(HTMLTableElement);
});

/** What is open. */
const kind = (): string | null | undefined =>
  document.querySelector('[data-nd-popup]')?.getAttribute('data-nd-popup');

test('Back closes a panel and the menu of a row, and the page does not get their keys', async () => {
  const key = vi.fn<(event: KeyboardEvent) => void>();
  window.addEventListener('keydown', key);
  onTestFinished(() => window.removeEventListener('keydown', key));
  const screen = await render(<BackProvider always>{parts['a long list']}</BackProvider>);
  for (const [button, name, inside] of [
    ['Filters', 'popover', '[role=dialog]'],
    ['Actions for Ada', 'menu', '[role=menu]'],
  ] as const) {
    await screen.getByRole('button', { name: button }).click();
    await expect.poll(kind).toBe(name);
    await expect.poll(() => find(inside).contains(document.activeElement)).toBe(true);
    await expect.poll(() => JSON.stringify(history.state)).toContain('ndPopups');
    key.mockClear();
    await userEvent.keyboard('{ArrowDown}');
    expect(key).not.toHaveBeenCalled();
    history.back();
    await expect.poll(kind).toBeUndefined();
  }
});

describe('sort', () => {
  test('a press sorts up, then down, then not at all', async () => {
    const change = vi.fn<(sort: unknown) => void>();
    const screen = await render(<DataTable {...base} onSortChange={change} />);
    const head = screen.getByRole('columnheader', { name: 'Name' });
    const button = screen.getByRole('button', { name: 'Name', exact: true });
    await button.click();
    await expect.element(head).toHaveAttribute('aria-sort', 'ascending');
    await button.click();
    await expect.element(head).toHaveAttribute('aria-sort', 'descending');
    expect(names()).toEqual(['Dan', 'Chloé', 'Björn', 'Ada']);
    await sees('output', 'Sorted by Name, descending');
    await button.click();
    await expect.element(head).toHaveAttribute('aria-sort', 'none');
    expect(names()).toEqual(['Ada', 'Björn', 'Chloé', 'Dan']);
    expect(change).toHaveBeenCalledTimes(3);
  });

  test('Shift adds a column, also from the keyboard', async () => {
    const screen = await render(<DataTable {...base} />);
    await screen.getByRole('button', { name: 'Age', exact: true }).click();
    expect(names()).toEqual(['Björn', 'Dan', 'Ada', 'Chloé']);
    find('thead .nd-data-sort').focus();
    await userEvent.keyboard('{Shift>}{Enter}{Enter}{/Shift}');
    await expect.poll(names).toEqual(['Dan', 'Björn', 'Ada', 'Chloé']);
    await sees('output', 'Sorted by Age, ascending; Name, descending');
  });

  test('a row without a value is last in each direction', async () => {
    const screen = await render(
      <DataTable {...base} defaultSort={[{ key: 'city', direction: 'ascending' }]} />,
    );
    expect(names().at(-1)).toBe('Björn');
    await screen.getByRole('button', { name: 'City', exact: true }).click();
    await expect.poll(names).toEqual(['Chloé', 'Ada', 'Dan', 'Björn']);
  });
});

describe('search and filters', () => {
  test('the search ignores case and accents', async () => {
    const screen = await render(<DataTable {...base} searchable />);
    await screen.getByRole('searchbox').fill('CHLOE');
    await expect.poll(names).toEqual(['Chloé']);
    await sees('output', '1 of 4 rows');
    await screen.getByRole('searchbox').fill('nobody');
    await expect.element(screen.getByText('No row matches.')).toBeVisible();
    await screen.getByRole('button', { name: 'Clear filters' }).click();
    await expect.poll(() => names().length).toBe(4);
  });

  test('all filters work together', async () => {
    const change = vi.fn<(filters: unknown) => void>();
    const screen = await render(<DataTable {...base} onFiltersChange={change} />);
    await screen.getByRole('button', { name: 'Filters' }).click();
    await screen.getByRole('checkbox', { name: /London/ }).click();
    await expect.poll(names).toEqual(['Ada', 'Dan']);
    await screen.getByRole('group', { name: 'Age' }).getByLabelText('To').fill('20');
    await expect.poll(names).toEqual(['Dan']);
    expect(change).toHaveBeenLastCalledWith([
      { key: 'city', value: ['London'] },
      { key: 'age', value: { to: 20 } },
    ]);
  });

  test('a filter for days includes the first and the last day', async () => {
    const value = { from: '2017-01-31', to: '2017-03-01' } as const;
    await render(<DataTable {...base} defaultFilters={[{ key: 'born', value }]} />);
    expect(names()).toEqual(['Björn', 'Dan']);
  });

  test('a filter for a row without a value finds it', async () => {
    const screen = await render(<DataTable {...base} />);
    await screen.getByRole('button', { name: 'Filters' }).click();
    await screen.getByRole('checkbox', { name: /No value/ }).click();
    await expect.poll(names).toEqual(['Björn']);
  });
});

describe('selection', () => {
  test('the box in the head is mixed, and selects only the rows that the filter shows', async () => {
    const change = vi.fn<(keys: readonly string[]) => void>();
    const filters = [{ key: 'city', value: ['London'] }];
    const screen = await render(
      <DataTable
        {...base}
        selectable
        defaultFilters={filters}
        defaultSelected={['b']}
        onSelectedChange={change}
      />,
    );
    const all = screen.getByRole('checkbox', { name: 'Select all rows' });
    await expect.element(all).not.toBePartiallyChecked();
    await screen.getByRole('checkbox', { name: 'Select Ada' }).click();
    await expect.element(all).toBePartiallyChecked();
    await sees('output', '2 selected');
    await all.click();
    expect(change).toHaveBeenLastCalledWith(['b', 'a', 'd']);
    await expect.element(all).toBeChecked();
    await all.click();
    expect(change).toHaveBeenLastCalledWith(['b']);
  });

  test('the application can control it', async () => {
    const screen = await render(<DataTable {...base} selectable selected={['c']} />);
    await screen.getByRole('checkbox', { name: 'Select Ada' }).click();
    await expect.element(screen.getByRole('checkbox', { name: 'Select Ada' })).not.toBeChecked();
    await expect.element(screen.getByRole('checkbox', { name: 'Select Chloé' })).toBeChecked();
  });
});

describe('rows', () => {
  test('a column without room is in the row that opens', async () => {
    await page.viewport(320, 700);
    const screen = await render(<DataTable {...base} selectable />);
    await expect.element(screen.getByRole('columnheader', { name: 'Born' })).not.toBeInTheDocument();
    await screen.getByRole('button', { name: 'Details of Ada' }).click();
    await sees('dd', '1815-12-10');
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
    expect(find('table').offsetWidth).toBeLessThanOrEqual(find('.nd-table').clientWidth);
    await page.viewport(1000, 700);
    await expect.element(screen.getByRole('button', { name: 'Details of Ada' })).not.toBeInTheDocument();
    await expect.element(screen.getByRole('definition')).not.toBeInTheDocument();
  });

  test('an open row comes and goes with the width, without an error of the browser', async () => {
    const errors: string[] = [];
    const note = (event: ErrorEvent): void => {
      errors.push(event.message);
      event.preventDefault();
    };
    window.addEventListener('error', note);
    onTestFinished(() => window.removeEventListener('error', note));
    await page.viewport(320, 700);
    const screen = await render(<DataTable {...base} selectable />);
    await screen.getByRole('button', { name: 'Details of Ada' }).click();
    const details = screen.getByRole('definition').first();
    for (let round = 0; round < 3; round++) {
      await expect.element(details).toBeVisible();
      await page.viewport(1000, 700);
      await expect.element(details).not.toBeInTheDocument();
      await page.viewport(480, 700);
    }
    expect(errors).toEqual([]);
  });

  test('the menu of a row runs an action and gives the focus back', async () => {
    const press = vi.fn<(name: string) => void>();
    const screen = await render(
      <DataTable
        {...base}
        actions={(row) => [
          {
            label: 'Delete',
            onSelect: () => {
              press(row.name);
            },
          },
        ]}
      />,
    );
    find('tbody tr:nth-child(3) .nd-data-actions button').focus();
    await userEvent.keyboard('{Enter}');
    await expect.element(screen.getByRole('menuitem', { name: 'Delete' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(press).toHaveBeenCalledExactlyOnceWith('Chloé');
    await expect.element(screen.getByRole('button', { name: 'Actions for Chloé' })).toHaveFocus();
  });
});

/** The columns that the table shows, without the ones for the controls. */
function shownColumns(): string[] {
  return [...document.querySelectorAll<HTMLElement>('thead th[aria-labelledby]')]
    .filter((head) => head.offsetWidth > 0)
    .map((head) => head.textContent);
}

/** The text of each cell in the first row that is on more than one line. */
function brokenCells(): string[] {
  return [...document.querySelectorAll<HTMLElement>('tbody tr:first-child > :is(th, td)')]
    .filter((cell) => {
      const range = document.createRange();
      range.selectNodeContents(cell);
      // Firefox also gives a box without a size for a hidden control.
      const boxes = [...range.getClientRects()].filter((box) => box.width > 0);
      return new Set(boxes.map((box) => Math.round(box.top))).size > 1;
    })
    .map((cell) => cell.textContent);
}

/** The place and the size of the whole table. */
function place(): string {
  return JSON.stringify(find('.nd-data-table').getBoundingClientRect());
}

describe('words without room', () => {
  const long = [
    { key: 'name', header: 'Run', cell: (row: Person) => row.name, value: (row: Person) => row.name },
    { key: 'branch', header: 'Branch', cell: () => 'integration_of_the_new_table_for_runs' },
    { key: 'commit', header: 'Commit', cell: () => '8f14e45fceea167a5a36' },
    { key: 'state', header: 'State', cell: () => 'Passed' },
  ];

  test.each([1000, 480, 320])('no word breaks at %i px', async (width) => {
    await page.viewport(width, 700);
    await render(<DataTable {...base} columns={long} pageSize={10} selectable />);
    await document.fonts.ready;
    expect(brokenCells()).toEqual([]);
    expect(find('table').offsetWidth).toBeLessThanOrEqual(find('.nd-table').clientWidth);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
    expect(shownColumns()[0]).toBe('Run');
    expect(shownColumns().length === long.length).toBe(width === 1000);
  });

  test('the columns are in the open row, and come back', async () => {
    await page.viewport(320, 700);
    const screen = await render(<DataTable {...base} columns={long} pageSize={10} />);
    await screen.getByRole('button', { name: 'Details of Ada' }).click();
    await expect
      .element(screen.getByRole('definition').first())
      .toHaveTextContent('integration_of_the_new_table_for_runs');
    await expectNoFaults();
    await page.viewport(1000, 700);
    await expect.element(screen.getByRole('button', { name: 'Details of Ada' })).not.toBeInTheDocument();
    await expect.element(screen.getByRole('definition')).not.toBeInTheDocument();
    expect(shownColumns()).toEqual(['Run', 'Branch', 'Commit', 'State']);
  });

  test('the columns with `from` go first', async () => {
    await page.viewport(560, 700);
    const columnsWithFrom = long.map((column) =>
      Object.assign({}, column, column.key === 'state' && { from: 's' as const }),
    );
    await render(<DataTable {...base} columns={columnsWithFrom} pageSize={10} />);
    expect(shownColumns()).toContain('Branch');
  });

  test('a longer word in new rows folds a column, and shorter ones move nothing', async () => {
    await page.viewport(480, 700);
    const rows = people.slice(0, 2);
    const screen = await render(<DataTable {...base} rows={rows} pageSize={10} />);
    // The table sets its initial widths again when the fonts are ready.
    await document.fonts.ready;
    const before = widths();
    await screen.rerender(<DataTable {...base} rows={people.slice(2)} pageSize={10} />);
    expect(widths()).toEqual(before);
    const longer = rows.map((row) =>
      // Long enough for a window with a scroll bar and for one without.
      Object.assign({}, row, { city: 'Llanfairpwllgwyngyllgogerychwyrndrobwllllantysil' }),
    );
    await screen.rerender(<DataTable {...base} rows={longer} pageSize={10} />);
    expect(brokenCells()).toEqual([]);
    expect(shownColumns()).toEqual(['Name', 'City']);
  });

  test('a word breaks if its column is alone and has no room', async () => {
    await page.viewport(320, 700);
    const rows = [{ id: 'x', name: 'x'.repeat(80), city: null, age: 1, born: '2000-01-01', active: true }];
    await render(<DataTable {...base} rows={rows} columns={long} pageSize={10} />);
    expect(shownColumns()).toEqual(['Run']);
    expect(find('table').offsetWidth).toBeLessThanOrEqual(find('.nd-table').clientWidth);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
  });
});

/** One column with this value. */
function named(value: (row: Person) => string): typeof columns {
  return [{ key: 'name', header: 'Name', cell: (row) => row.name, value }];
}

/** What a form sends for the notes. */
function sent(): unknown[] {
  return new FormData(document.querySelector('form') ?? undefined).getAll('note');
}

/** The ids that must be unique. */
function ids(): string[] {
  return [...document.querySelectorAll('[id^=note-]')].map((item) => item.id);
}

describe('what changes while the table is open', () => {
  const remove = vi.fn<() => void>();
  const withMenu = (disabled: boolean, rows = people): ReactElement => (
    <DataTable
      {...base}
      rows={rows}
      actions={() => [{ label: 'Delete', disabled, onSelect: remove }]}
      pageSize={10}
    />
  );

  test('the open menu has the present actions, and closes if its row goes away', async () => {
    const screen = await render(withMenu(false));
    await screen.getByRole('button', { name: 'Actions for Ada' }).click();
    const item = screen.getByRole('menuitem', { name: 'Delete' });
    await expect.element(item).toBeVisible();
    await screen.rerender(withMenu(true));
    await expect.element(item).toHaveAttribute('aria-disabled', 'true');
    find('[role=menuitem]').click();
    expect(remove).not.toHaveBeenCalled();
    await screen.rerender(withMenu(false, people.slice(1)));
    await expect.element(screen.getByRole('menu')).not.toBeInTheDocument();
    await screen.rerender(withMenu(false));
    await expect.element(screen.getByRole('menu')).not.toBeInTheDocument();
  });

  test('a new `value` under the same key sorts, searches and filters again', async () => {
    const sort = [{ key: 'name', direction: 'ascending' }] as const;
    const rows = people.slice(0, 3);
    const up = named((row) => String(rows.indexOf(row)));
    const down = named((row) => String(9 - rows.indexOf(row)));
    const screen = await render(<DataTable {...base} rows={rows} columns={up} sort={sort} />);
    const first = names();
    await screen.rerender(<DataTable {...base} rows={rows} columns={down} sort={sort} />);
    await expect.poll(names).toEqual(first.toReversed());
    await screen.rerender(<DataTable {...base} rows={rows} columns={down} search="9" />);
    await expect.poll(names).toEqual(first.slice(0, 1));
  });

  test('a new locale sorts again', async () => {
    const rows = ['z', 'ä'].map((name) => Object.assign({}, people[0], { id: name, name }));
    const sort = [{ key: 'name', direction: 'ascending' }] as const;
    const screen = await render(<DataTable {...base} rows={rows} sort={sort} locale="de" />);
    expect(names()).toEqual(['ä', 'z']);
    await screen.rerender(<DataTable {...base} rows={rows} sort={sort} locale="sv" />);
    await expect.poll(names).toEqual(['z', 'ä']);
  });
});

test.each(['folded', 'from'])('a form sends a control in a column (%s) one time', async (why) => {
  const wide = why === 'folded' ? 'integration_of_the_new_table_in_the_application' : 'x';
  const controls: typeof columns = [
    { key: 'name', header: 'Name', cell: (row) => row.name, value: (row) => row.name },
    {
      key: 'note',
      header: <span id="note-head">Note</span>,
      name: 'Note',
      ...(why === 'from' && { from: 'l' as const }),
      cell: (row) => (
        <>
          <input type="hidden" name="note" id={`note-${row.id}`} value={row.id} /> {wide}
        </>
      ),
    },
  ];
  const all = people.map((row) => row.id);
  await page.viewport(320, 700);
  const screen = await render(
    <form>
      <DataTable {...base} columns={controls} pageSize={10} />
    </form>,
  );
  expect(sent()).toEqual(all);
  await screen.getByRole('button', { name: 'Details of Ada' }).click();
  await expect.element(screen.getByRole('definition')).toBeVisible();
  expect(sent()).toHaveLength(all.length);
  expect(new Set(sent())).toEqual(new Set(all));
  expect(ids()).toHaveLength(all.length + 1);
  expect(new Set(ids()).size).toBe(all.length + 1);
  // Back in its cell, and the word has room there.
  await page.viewport(1000, 700);
  await expect.element(screen.getByRole('definition')).not.toBeInTheDocument();
  expect(sent()).toEqual(all);
  expect(find('tbody td:has(input)').textContent).toContain(wide);
  expect(brokenCells()).toEqual([]);
  await page.viewport(320, 700);
  await expect.element(screen.getByRole('definition')).toBeVisible();
  expect(sent()).toHaveLength(all.length);
});

test('a longer word in the only open row keeps its column folded', async () => {
  await page.viewport(340, 700);
  const long: typeof columns = [
    { key: 'name', header: 'Name', cell: (row) => row.name, value: (row) => row.name },
    {
      key: 'code',
      header: 'Code',
      cell: (row) => (row.id === 'a' ? 'integration_of_the_new_table_in_the_application' : 'x'),
    },
  ];
  const screen = await render(<DataTable {...base} columns={long} pageSize={10} />);
  await screen.getByRole('button', { name: 'Details of Ada' }).click();
  await page.viewport(330, 700);
  await expect.element(screen.getByRole('definition')).toBeVisible();
  expect(shownColumns()).toEqual(['Name']);
  await page.viewport(1000, 700);
  await expect.poll(shownColumns).toEqual(['Name', 'Code']);
  expect(brokenCells()).toEqual([]);
});

test('a scroll of a long list does not read all rows again', async () => {
  let reads = 0;
  const { LongBody } = await import('../src/long-body.tsx');
  const rows = many(50_000).map((original) => ({
    get id() {
      reads += 1;
      return original.id;
    },
    original,
  }));
  const open = new Set<string>();
  const box = document.createElement('div');
  box.style.height = '400px';
  box.style.overflow = 'auto';
  document.body.append(box);
  const scroller = { current: box };
  function List(): ReactElement {
    return (
      <table>
        <tbody>
          <LongBody
            rows={rows}
            open={open}
            scroller={scroller}
            renderRow={(row, index, line) => (
              <tr key={row.id} ref={line.measure} data-index={line.index}>
                <td>{index}</td>
              </tr>
            )}
            renderDetail={(row) => <tr key={row.id} />}
          />
        </tbody>
      </table>
    );
  }
  const screen = await render(<List />, { container: box });
  await screen.rerender(<List />);
  await expect.poll(() => document.querySelectorAll('tr[data-index]').length).toBeGreaterThan(5);
  await new Promise((resolve) => setTimeout(resolve, 200));
  reads = 0;
  box.scrollTop = 1500;
  await expect.poll(() => Number(find('tr[data-index]').dataset['index'])).toBeGreaterThan(20);
  expect(reads).toBeGreaterThan(0);
  expect(reads).toBeLessThan(5000);
  await screen.unmount();
  box.remove();
});

test('all empty values are one choice, and are last in the sort', async () => {
  const rows = [null, '', 'Oslo', undefined].map((city, index) =>
    Object.assign({}, people[0], { id: String(index), name: `P${String(index)}`, city }),
  );
  const change = vi.fn<(filters: unknown) => void>();
  const given = { rows: rows as readonly Person[], onFiltersChange: change };
  const screen = await render(<DataTable {...base} {...given} filters={[{ key: 'city', value: [null] }]} />);
  expect(names()).toEqual(['P0', 'P1', 'P3']);
  await screen.getByRole('button', { name: /^Filters/ }).click();
  const choice = screen.getByRole('checkbox', { name: /No value/ });
  await expect.element(choice).toBeChecked();
  expect(choice.elements()).toHaveLength(1);
  await choice.click();
  expect(change).toHaveBeenLastCalledWith([]);
  await screen.rerender(<DataTable {...base} {...given} filters={[{ key: 'city', value: ['Oslo'] }]} />);
  await choice.click();
  expect(change).toHaveBeenLastCalledWith([{ key: 'city', value: ['Oslo', null] }]);
  await screen.rerender(
    <DataTable {...base} {...given} filters={[]} sort={[{ key: 'city', direction: 'ascending' }]} />,
  );
  await expect.poll(() => names()[0]).toBe('P2');
});

/** A page of `size` people from a server with 95. It shows the answer as it is. */
function Served(
  props: Partial<
    Pick<
      DataTableProps<Person>,
      | 'columns'
      | 'search'
      | 'sort'
      | 'filters'
      | 'onSearchChange'
      | 'onSortChange'
      | 'onFiltersChange'
      | 'onPageChange'
      | 'onSelectedChange'
      | 'exportName'
      | 'onExport'
      | 'loading'
    >
  >,
): ReactElement {
  const [at, setAt] = useState(1);
  const rows = useMemo(() => many(95).slice((at - 1) * 10, at * 10), [at]);
  return (
    <DataTable
      {...base}
      caption="Server"
      rows={rows}
      total={95}
      pageSize={10}
      page={at}
      searchable
      selectable
      {...props}
      onPageChange={(next) => {
        setAt(next);
        props.onPageChange?.(next);
      }}
    />
  );
}

describe('rows from a server', () => {
  test('shows the rows as they are, and reports each change', async () => {
    const report = vi.fn<(name: string, value: unknown) => void>();
    const screen = await render(
      <Served
        search=""
        sort={[{ key: 'name', direction: 'descending' }]}
        filters={[{ key: 'city', value: ['Oslo'] }]}
        onSearchChange={(value) => report('search', value)}
        onSortChange={(value) => report('sort', value)}
        onPageChange={(value) => report('page', value)}
      />,
    );
    const first = names();
    expect(first).toHaveLength(10);
    expect(first[0]).toBe('Person 0');
    await sees('output', '95 rows');
    expect(find('table').getAttribute('aria-rowcount')).toBe('96');
    await screen.getByRole('button', { name: 'Next page' }).click();
    expect(report).toHaveBeenLastCalledWith('page', 2);
    expect(names()[0]).toBe('Person 10');
    expect(find('tbody tr').getAttribute('aria-rowindex')).toBe('12');
    report.mockClear();
    await screen.getByRole('button', { name: 'Name', exact: true }).click();
    // The sort was descending, so the next one is no sort. It also goes back to the first page.
    expect(report.mock.calls).toEqual([
      ['sort', []],
      ['page', 1],
    ]);
    report.mockClear();
    await screen.getByRole('searchbox').fill('x');
    expect(report.mock.calls).toEqual([['search', 'x']]);
    await expect.element(screen.getByRole('searchbox')).toHaveValue('');
    expect(names()[0]).toBe('Person 0');
  });

  test('the selection keeps its keys over the pages, and "all" is only this page', async () => {
    const change = vi.fn<(keys: readonly string[]) => void>();
    const screen = await render(<Served onSelectedChange={change} />);
    const all = screen.getByRole('checkbox', { name: 'Select all rows of this page' });
    await all.click();
    await sees('output', '10 selected');
    await screen.getByRole('button', { name: 'Next page' }).click();
    await expect.element(all).not.toBeChecked();
    await screen.getByRole('checkbox', { name: 'Select Person 12' }).click();
    await expect.element(all).toBePartiallyChecked();
    await sees('output', '11 selected');
    expect(change.mock.lastCall?.[0]).toEqual([...many(10).map((row) => row.id), '12']);
    await screen.getByRole('button', { name: 'Previous page' }).click();
    await expect.element(all).toBeChecked();
    await all.click();
    expect(change).toHaveBeenLastCalledWith(['12']);
  });

  test('the choices come from the application, without a count', async () => {
    const change = vi.fn<(filters: unknown) => void>();
    const options = [
      { value: 'Rome', label: 'Roma' },
      { value: null, label: 'Unknown' },
    ];
    const served = columns.map((column) => Object.assign({}, column, column.key === 'city' && { options }));
    const screen = await render(<Served columns={served} onFiltersChange={change} />);
    await screen.getByRole('button', { name: 'Filters' }).click();
    await expect.element(screen.getByRole('checkbox', { name: 'London' })).not.toBeInTheDocument();
    await screen.getByRole('checkbox', { name: 'Roma', exact: true }).click();
    expect(change).toHaveBeenLastCalledWith([{ key: 'city', value: ['Rome'] }]);
    expect(names()).toHaveLength(10);
  });

  test('a choice filter without options is not there', async () => {
    const screen = await render(<Served />);
    await screen.getByRole('button', { name: 'Filters' }).click();
    await expect.element(screen.getByRole('group', { name: 'Age' })).toBeVisible();
    await expect.element(screen.getByRole('group', { name: 'City' })).not.toBeInTheDocument();
  });

  test('the export needs a function of the application', async () => {
    const save = vi.fn<(keys: readonly { key: string }[]) => void>();
    const screen = await render(<Served exportName="people.csv" />);
    const button = screen.getByRole('button', { name: 'Export CSV' });
    await expect.element(button).not.toBeInTheDocument();
    await screen.rerender(<Served onExport={save} />);
    await button.click();
    expect(save.mock.lastCall?.[0].map(({ key }) => key)).toEqual(['name', 'city', 'age', 'born']);
  });

  test('the old rows stay while the new ones load, and nothing moves', async () => {
    const screen = await render(<Served />);
    const before = [place(), widths(), names()];
    await screen.rerender(<Served loading />);
    await expect.element(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
    expect([place(), widths(), names()]).toEqual(before);
  });

  test('goes to the new last page if its page went away', async () => {
    const change = vi.fn<(page: number) => void>();
    const last = { ...base, caption: 'Server', rows: people, pageSize: 10, page: 9, onPageChange: change };
    const screen = await render(<DataTable {...last} total={0} loading />);
    await screen.rerender(<DataTable {...last} total={85} />);
    expect(change).not.toHaveBeenCalled();
    await screen.rerender(<DataTable {...last} total={42} />);
    await expect.poll(() => change.mock.lastCall).toEqual([5]);
  });

  test('says the reason if there are no rows', async () => {
    const none = { ...base, rows: [], total: 0, pageSize: 10, searchable: true };
    const screen = await render(<DataTable {...none} />);
    await expect.element(screen.getByText('Nothing to show.')).toBeVisible();
    await screen.rerender(<DataTable {...none} search="x" />);
    await expect.element(screen.getByText('No row matches.')).toBeVisible();
  });
});

describe('columns', () => {
  test('the user hides a column, and the last column cannot go', async () => {
    const screen = await render(<DataTable {...base} />);
    await screen.getByRole('button', { name: 'Columns' }).click();
    await screen.getByRole('checkbox', { name: 'City' }).click();
    await expect.element(screen.getByRole('columnheader', { name: 'City' })).not.toBeInTheDocument();
    await expect.element(screen.getByRole('checkbox', { name: 'Name' })).toBeDisabled();
  });

  test.each(['ltr', 'rtl'])('the arrow keys change the width, %s', async (direction) => {
    document.documentElement.dir = direction;
    await render(<DataTable {...base} />);
    const handle = find('[role=separator]');
    const width = (): number => find(firstHead).offsetWidth;
    const before = width();
    const all = find('table').offsetWidth;
    handle.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(width() - before).toBe(direction === 'ltr' ? 16 : -16);
    expect(Number(handle.getAttribute('aria-valuenow'))).toBe(width());
    expect(find('table').offsetWidth).toBe(all);
  });

  test('a width stays when the box changes, and the table fits', async () => {
    await render(<DataTable {...base} />);
    find('[role=separator]').focus();
    for (let step = 0; step < 12; step += 1) await userEvent.keyboard('{ArrowRight}');
    const part = (): number => find(firstHead).offsetWidth / find('table').offsetWidth;
    const before = part();
    await page.viewport(920, 700);
    await expect.poll(() => find('table').offsetWidth <= find('.nd-table').clientWidth).toBe(true);
    expect(Math.abs(part() - before)).toBeLessThan(0.01);
  });
});

describe('a long list', () => {
  test('has only the visible rows, and the end can be reached', async () => {
    const rows = many(50_000);
    await render(<DataTable {...base} rows={rows} />);
    expect(document.querySelectorAll('tbody tr').length).toBeLessThan(60);
    expect(find('table').getAttribute('aria-rowcount')).toBe('50001');
    const box = find('.nd-table');
    await expect
      .poll(() => {
        box.scrollTop = box.scrollHeight;
        return names().at(-1);
      })
      .toBe('Person 49999');
    expect(find('tbody tr:last-child').getAttribute('aria-rowindex')).toBe('50001');
    expect(find(firstHead).getBoundingClientRect().top).toBeCloseTo(box.getBoundingClientRect().top, 0);
  });

  test('a scroll does not move the columns or lose the focus', async () => {
    const rows = [
      ...many(100),
      ...many(5000)
        .slice(100)
        .map((row) => Object.assign({}, row, { name: `${row.name} with a long name` })),
    ];
    const screen = await render(<DataTable {...base} rows={rows} selectable />);
    const check = screen.getByRole('checkbox', { name: 'Select Person 3', exact: true });
    const element = check.element();
    if (element instanceof HTMLElement) element.focus();
    const before = widths();
    await expect
      .poll(() => {
        find('.nd-table').scrollTop = 60_000;
        return names().some((name) => name.includes('long'));
      })
      .toBe(true);
    expect(widths()).toEqual(before);
    expect(document.activeElement).toBe(element);
  });

  test('an open row takes room in the list', async () => {
    const screen = await render(
      <DataTable {...base} rows={many(1000)} detail={(row) => <p>About {row.name}</p>} />,
    );
    const height = find('table').offsetHeight;
    await screen.getByRole('button', { name: 'Details of Person 2', exact: true }).click();
    await expect.element(screen.getByText('About Person 2', { exact: true })).toBeVisible();
    await expect.poll(() => find('table').offsetHeight).toBeGreaterThan(height + 20);
  });
});

describe('pages', () => {
  test('the user goes through the pages, and a filter goes back to the first', async () => {
    const screen = await render(
      <DataTable {...base} rows={many(95)} defaultPageSize={10} pageSizes={[10, 50]} searchable />,
    );
    await screen.getByRole('button', { name: 'Next page' }).click();
    await expect.element(screen.getByText('11–20 of 95')).toBeVisible();
    expect(names()[0]).toBe('Person 10');
    expect(find('tbody tr').getAttribute('aria-rowindex')).toBe('12');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Rows per page' }), '50');
    await expect.element(screen.getByText('1–50 of 95')).toBeVisible();
    await screen.getByRole('button', { name: 'Next page' }).click();
    await expect.element(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
    await screen.getByRole('searchbox').fill('Person 9');
    await expect.element(screen.getByText('1–6 of 6')).toBeVisible();
  });

  test('the pages of two tables have different names', async () => {
    await render(
      <>
        <DataTable {...base} caption="Open" rows={many(20)} pageSize={10} />
        <DataTable {...base} caption="Closed" rows={many(20)} pageSize={10} />
      </>,
    );
    await expect.element(page.getByRole('navigation', { name: 'Pages Open' })).toBeVisible();
    await expect.element(page.getByRole('navigation', { name: 'Pages Closed' })).toBeVisible();
  });

  test('the head stays at the top of the page', async () => {
    await render(<DataTable {...base} rows={many(100)} pageSize={100} />);
    window.scrollTo(0, 1000);
    await expect.poll(() => Math.round(find(firstHead).getBoundingClientRect().top)).toBe(0);
    window.scrollTo(0, 0);
  });
});

/** The first answer is an error. */
function Loads(): ReactElement {
  const [failed, setFailed] = useState(true);
  return failed ? (
    <DataTable
      {...base}
      rows={[]}
      error="No answer."
      onRetry={() => {
        setFailed(false);
      }}
    />
  ) : (
    <DataTable {...base} />
  );
}

describe('states', () => {
  test('rows can come after an error', async () => {
    const screen = await render(<Loads />);
    await sees('[role=alert]', 'No answer');
    await expect.element(screen.getByRole('table')).not.toBeInTheDocument();
    await screen.getByRole('button', { name: 'Try again' }).click();
    await expect.element(screen.getByRole('table', { name: 'People' })).toBeVisible();
    expect(find('table').style.tableLayout).toBe('fixed');
  });

  test('says that it loads', async () => {
    const screen = await render(<DataTable {...base} rows={[]} loading />);
    await expect.element(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
    await sees('output', 'Loading');
  });
});

test('exports the rows that the filters show, without hidden columns', async () => {
  const blobs: Blob[] = [];
  const make = vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    if (blob instanceof Blob) blobs.push(blob);
    return 'blob:none';
  });
  const press = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
  const screen = await render(
    <DataTable
      {...base}
      rows={people}
      columns={columns.map((column) => Object.assign({}, column, { hidden: column.key === 'born' }))}
      defaultFilters={[{ key: 'city', value: ['London'] }]}
      defaultSort={[{ key: 'age', direction: 'ascending' }]}
      exportName="people.csv"
    />,
  );
  await screen.getByRole('button', { name: 'Export CSV' }).click();
  expect(await blobs[0]?.text()).toBe('"Name","City","Age"\r\n"Dan","London",9\r\n"Ada","London",36');
  make.mockRestore();
  press.mockRestore();
});

test('a column can give the row key and the application can hide columns', async () => {
  const change = vi.fn<(keys: readonly string[]) => void>();
  const screen = await render(
    <DataTable {...base} rowKey="name" hiddenColumns={['age']} onHiddenColumnsChange={change} />,
  );
  expect(find('tbody tr').dataset['key']).toBe('Ada');
  expect(shownColumns()).not.toContain('Age');
  await screen.getByRole('button', { name: 'Columns' }).click();
  await screen.getByRole('checkbox', { name: 'Age' }).click();
  expect(change).toHaveBeenLastCalledWith([]);
  expect(shownColumns()).not.toContain('Age');
  await screen.rerender(<DataTable {...base} rowKey="born" hiddenColumns={[]} />);
  expect(shownColumns()).toContain('Age');
  expect(find('tbody tr').dataset['key']).toBe('1815-12-10');
});

test('a wrong sort, filter or size from JavaScript shows the original rows', async () => {
  const wrong = {
    sort: [{ key: 'age', direction: 'up' }],
    filters: [{ key: 'age', value: 'wrong' }],
    pageSize: 0,
  };
  // @ts-expect-error JavaScript can send an unknown sort direction.
  await render(<DataTable {...base} {...wrong} />);
  expect(names()).toEqual(people.map((row) => row.name));
  expect(find('th[aria-sort]').getAttribute('aria-sort')).toBe('none');
  expect(find('output').textContent).not.toContain('undefined');
});

describe.each([
  ['paper', 'light'],
  ['transit', 'dark'],
])('%s %s', (look, scheme) => {
  test('all column widths, sorts and filters have accessible names', async () => {
    setLook(look, scheme);
    await page.viewport(1200, 830);
    const extra = (['s', 'm', 'l'] as const).map((from) => ({
      key: from,
      from,
      header: from,
      cell: () => from,
    }));
    const screen = await render(
      <DataTable
        {...base}
        columns={[
          ...columns,
          ...extra,
          {
            key: 'symbol',
            header: <span aria-hidden="true">#</span>,
            name: 'Run number',
            cell: (row) => row.id,
            value: (row) => row.id,
          },
        ]}
        defaultSort={[
          { key: 'age', direction: 'descending' },
          { key: 'name', direction: 'ascending' },
        ]}
      />,
    );
    await expect.element(screen.getByRole('button', { name: 'Run number', exact: true })).toBeVisible();
    await expect.element(screen.getByRole('columnheader', { name: 'Run number' })).toBeVisible();
    await expectNoFaults();
    await screen.getByRole('button', { name: 'Filters' }).click();
    await expect.element(screen.getByRole('dialog')).toBeVisible();
    await expectNoFaults();
  });

  test.each(['ltr', 'rtl'])('empty and single rows fit in a narrow box with 50 columns, %s', async (dir) => {
    setLook(look, scheme);
    await page.viewport(320, 720);
    document.documentElement.dir = dir;
    const word = 'a'.repeat(200);
    const wide = Array.from({ length: 50 }, (_, index) => ({
      key: String(index),
      header: index === 0 ? word : String(index),
      cell: () => word,
    }));
    for (const rows of [[], people.slice(0, 1)]) {
      const screen = await render(
        <DataTable {...base} rows={rows} columns={wide} showCaption caption={word} pageSize={10} />,
      );
      await document.fonts.ready;
      const fits = (): void => {
        const box = find('.nd-table');
        expect(find('table').offsetWidth).toBeLessThanOrEqual(box.clientWidth);
        expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth + 1);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
      };
      fits();
      if (rows.length) {
        await screen.getByRole('button', { name: /Details of/ }).click();
        await expect.element(screen.getByRole('definition').first()).toBeVisible();
        fits();
      }
      await screen.unmount();
    }
  });
});

const sizes = [
  { id: 'a', name: 'item 10', size: '2 MB', change: -5 },
  { id: 'b', name: 'item 9', size: '900 KB', change: 20 },
  { id: 'c', name: 'item 1', size: null, change: 0 },
];
const sizeColumns: readonly DataColumn<(typeof sizes)[number]>[] = [
  { key: 'name', header: 'Name', cell: (row) => row.name, value: (row) => row.name },
  { key: 'size', header: 'Size', cell: (row) => row.size, value: (row) => row.size },
  { key: 'change', header: 'Change', cell: (row) => row.change, show: 'bar', value: (row) => row.change },
];
const keys = (): string[] =>
  [...document.querySelectorAll('tbody tr[data-key]')].map((row) => row.getAttribute('data-key') ?? '');

const sorted = (direction: 'ascending' | 'descending') => (
  <DataTable
    caption="Sizes"
    columns={sizeColumns}
    rows={sizes}
    rowKey={(row) => row.id}
    defaultPageSize={9}
    sort={[{ key: 'size', direction }]}
  />
);

const head = (name: string) => page.getByRole('button', { name, exact: true });

describe('what it shares with AnswerTable', () => {
  test('a unit counts in the sort, and an empty cell is last', async () => {
    const screen = await render(sorted('ascending'));
    expect(keys()).toEqual(['b', 'a', 'c']);
    await screen.rerender(sorted('descending'));
    expect(keys()).toEqual(['a', 'b', 'c']);
    expect(document.querySelectorAll('.nd-cell-bar')).toHaveLength(3);
  });

  test('the first cell makes its row the current one, and a second press takes it back', async () => {
    const change = vi.fn<(key: string | null) => void>();
    const show = (current?: string) => (
      <DataTable
        caption="Sizes"
        columns={sizeColumns}
        rows={sizes}
        rowKey={(row) => row.id}
        defaultPageSize={9}
        current={current}
        onCurrentChange={change}
      />
    );
    const screen = await render(show());
    await page.getByRole('button', { name: 'item 9', exact: true }).click();
    await screen.rerender(show('b'));
    await expect
      .element(page.getByRole('button', { name: 'item 9', exact: true }))
      .toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'item 9', exact: true }).click();
    expect(change.mock.calls).toEqual([['b'], [null]]);
  });

  test('a currency in only some cells, and a "—", do not change the order', async () => {
    const rows = ['$1,200', '900', '—', '$30'].map((size, index) => ({
      id: String(index),
      name: `item ${String(index)}`,
      size,
      change: 0,
    }));
    const show = (direction: 'ascending' | 'descending') => (
      <DataTable
        caption="Prices"
        columns={sizeColumns}
        rows={rows}
        rowKey={(row) => row.id}
        defaultPageSize={9}
        sort={[{ key: 'size', direction }]}
      />
    );
    const screen = await render(show('ascending'));
    expect(keys()).toEqual(['3', '1', '0', '2']);
    await screen.rerender(show('descending'));
    expect(keys()).toEqual(['0', '1', '3', '2']);
  });

  test('a row with an empty first cell can be the current one', async () => {
    const change = vi.fn<(key: string | null) => void>();
    await render(
      <DataTable
        caption="Sizes"
        columns={sizeColumns}
        rows={[{ id: 'x', name: '', size: '2 MB', change: 1 }]}
        rowKey={(row) => row.id}
        defaultPageSize={9}
        onCurrentChange={change}
      />,
    );
    await page.getByRole('button', { name: '2 MB', exact: true }).click();
    expect(change.mock.calls).toEqual([['x']]);
  });

  test.each(['ltr', 'rtl'])('the arrow keys go from head to head: %s', async (direction) => {
    document.documentElement.dir = direction;
    try {
      await render(
        <DataTable
          caption="Sizes"
          columns={sizeColumns}
          rows={sizes}
          rowKey={(row) => row.id}
          defaultPageSize={9}
        />,
      );
      const [forward, backward] =
        direction === 'rtl' ? ['{ArrowLeft}', '{ArrowRight}'] : ['{ArrowRight}', '{ArrowLeft}'];
      head('Name').element().focus();
      await userEvent.keyboard(forward);
      await expect.element(head('Size')).toHaveFocus();
      await userEvent.keyboard('{End}');
      await expect.element(head('Change')).toHaveFocus();
      await userEvent.keyboard(backward);
      await expect.element(head('Size')).toHaveFocus();
      const stops = [...document.querySelectorAll('thead [tabindex="0"]')].map(
        (stop) => stop.getAttribute('aria-label') ?? stop.textContent,
      );
      expect(stops).toEqual(['Size', 'Width of Size']);
      await userEvent.keyboard('{Home}');
      await expect.element(head('Name')).toHaveFocus();
    } finally {
      document.documentElement.removeAttribute('dir');
    }
  });

  test('a screen reader hears the new page', async () => {
    await render(
      <DataTable
        caption="Sizes"
        columns={sizeColumns}
        rows={sizes}
        rowKey={(row) => row.id}
        defaultPageSize={2}
      />,
    );
    await page.getByRole('button', { name: 'Next page' }).click();
    await expect.poll(() => document.querySelector('output')?.textContent).toBe('3 rows. 3–3 of 3');
  });
});

test('the number of a line stays with the name of its file, also in a narrow column', async () => {
  const paths = [
    'data-model.md',
    'src/credit-notes/monthly-credit.ts',
    'packages/server/src/the-session-store.ts',
  ];
  const words = 'Some words that say what is wrong in this file, and what a person can do about it now.';
  for (const width of [undefined, 9]) {
    const screen = await render(
      <DataTable
        caption="Faults"
        columns={[
          {
            key: 'file',
            header: 'File',
            value: ({ path }) => path,
            cell: ({ path }) => <FileLink path={path} lines="124" href="/a" />,
            ...(width === undefined ? {} : { width }),
          },
          { key: 'fault', header: 'Fault', cell: () => words },
        ]}
        rows={paths.map((path) => ({ path }))}
        rowKey={({ path }) => path}
      />,
    );
    const numbers = [...document.querySelectorAll('.nd-file-link-lines')];
    expect(numbers).toHaveLength(3);
    for (const [at, number] of numbers.entries()) {
      const cell = number.closest('td') ?? document.body;
      expect(number.getClientRects()).toHaveLength(1);
      expect(number.textContent || number.getAttribute('data-text')).toBe(
        `${paths[at]?.slice(-3) ?? ''}:124`,
      );
      expect(number.getBoundingClientRect().right).toBeLessThanOrEqual(
        cell.getBoundingClientRect().right + 1,
      );
    }
    await screen.unmount();
  }
});
