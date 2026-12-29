import { createRef, useState, cloneElement, type ReactElement } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { DataTable } from '../src/index.ts';
import { base, columns, many, parts, people } from './examples.tsx';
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
    const value = { from: '2017-01-31', to: '2017-03-01' };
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
      <DataTable {...base} rows={many(95)} pageSize={10} pageSizes={[10, 50]} searchable />,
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
