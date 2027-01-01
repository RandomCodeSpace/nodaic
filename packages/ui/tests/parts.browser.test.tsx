import './rooms.css';
import { cloneElement, createRef, type ReactElement, type ReactNode } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Banner,
  Bar,
  Button,
  CloseIcon,
  Count,
  IconButton,
  Checkbox,
  Dot,
  Field,
  MeterColor,
  Progress,
  RadioGroup,
  Segmented,
  ShareMeter,
  Select,
  Switch,
  Table,
  Tag,
  TextInput,
  Theme,
  Translation,
  type Column,
} from '../src/index.ts';
import { beside, parts } from './parts.tsx';
import { expectNoFaults, setLook } from './setup.ts';

describe.each([
  ['paper', 'light'],
  ['paper', 'dark'],
  ['transit', 'light'],
  ['transit', 'dark'],
])('%s %s', (look, scheme) => {
  test.each(Object.entries(parts))('%s has no accessibility fault', async (name, part) => {
    setLook(look, scheme);
    await render(
      <>
        {part}
        {beside[name]}
      </>,
    );
    // A color in the middle of its movement is no design.
    for (const animation of document.getAnimations())
      if (animation.effect?.getTiming().iterations !== Infinity) animation.finish();
    await expectNoFaults();
  });
});

// These have no element of their own.
test.each(
  Object.entries(parts).filter(([name]) => !['BackProvider', 'Covered', 'Translation'].includes(name)),
)('%s gives its element to a ref', async (_, part) => {
  const target = createRef<Element>();
  await render(cloneElement(part, { ref: target }));
  expect(target.current).toBeInstanceOf(Element);
});

const views = [
  { value: 'graph', label: 'Graph' },
  { value: 'table', label: 'Table' },
] as const;

describe('Button', () => {
  test('a busy button keeps its focus and ignores a press', async () => {
    const press = vi.fn<() => void>();
    const screen = await render(<Button onClick={press}>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });
    await button.click();
    await screen.rerender(
      <Button busy onClick={press}>
        Save
      </Button>,
    );
    await userEvent.keyboard('{Enter}');
    expect(press).toHaveBeenCalledTimes(1);
    await expect.element(button).toHaveFocus();
    await expect.element(button).toHaveAttribute('aria-busy', 'true');
  });

  test('a busy button keeps its width, and its text for a screen reader', async () => {
    const screen = await render(<Button variant="primary">Save the file</Button>);
    const button = screen.getByRole('button', { name: 'Save the file' });
    const { width, height } = button.element().getBoundingClientRect();
    await screen.rerender(
      <Button variant="primary" busy>
        Save the file
      </Button>,
    );
    await expect.element(button).toHaveAccessibleName('Save the file');
    const busy = button.element().getBoundingClientRect();
    expect([busy.width, busy.height]).toEqual([width, height]);
  });

  test('a tiny button shows 24 px and takes a press in 32 px', async () => {
    const press = vi.fn<() => void>();
    await render(
      <div className="test-room">
        <IconButton label="Close" size="tiny" onClick={press}>
          <CloseIcon />
        </IconButton>
      </div>,
    );
    const button = page.getByRole('button', { name: 'Close' }).element();
    const { left, top, width, height } = button.getBoundingClientRect();
    expect([width, height]).toEqual([24, 24]);
    expect(document.elementFromPoint(left - 3, top - 3)).toBe(button);
    expect(document.elementFromPoint(left - 6, top + 12)).not.toBe(button);
  });

  test('a button in a sentence has the letters of the sentence', async () => {
    await render(
      <p className="test-large">
        12 lines are hidden. <Button variant="link">Show all lines</Button>
      </p>,
    );
    const style = getComputedStyle(page.getByRole('button').element());
    expect([style.fontSize, style.textDecorationLine]).toEqual(['20px', 'underline']);
  });

  test('a grey button gets the color of the text while its popup is open, and keeps its fill', async () => {
    // The mouse lies where a different test left it.
    await userEvent.hover(document.documentElement, { position: { x: innerWidth - 2, y: innerHeight - 2 } });
    const screen = await render(
      <IconButton label="More" tone="neutral" aria-haspopup="menu" aria-expanded="false">
        <CloseIcon />
      </IconButton>,
    );
    const button = screen.getByRole('button').element();
    const rest = getComputedStyle(button);
    const grey = rest.color;
    expect(rest.backgroundColor).toBe('rgba(0, 0, 0, 0)');
    await screen.rerender(
      <IconButton label="More" tone="neutral" aria-haspopup="menu" aria-expanded="true">
        <CloseIcon />
      </IconButton>,
    );
    await Promise.all(button.getAnimations().map((animation) => animation.finished));
    const open = getComputedStyle(button);
    expect(open.color).toBe(getComputedStyle(document.body).color);
    expect(open.color).not.toBe(grey);
    expect(open.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
  });

  test('looks off with `aria-disabled`, but keeps the focus and its press', async () => {
    const press = vi.fn<() => void>();
    const screen = await render(
      <>
        <Button aria-disabled="true" onClick={press}>
          Next
        </Button>
        <Button disabled>Off</Button>
      </>,
    );
    const button = screen.getByRole('button', { name: 'Next' });
    await userEvent.tab();
    await expect.element(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(press).toHaveBeenCalledOnce();
    const [next, off] = screen.container.querySelectorAll('button');
    if (!next || !off) throw new Error('No buttons');
    expect(getComputedStyle(next).color).toBe(getComputedStyle(off).color);
  });

  test('an icon of a different library fits the size of the button', async () => {
    const icon = <svg width="24" height="24" viewBox="0 0 24 24" />;
    const screen = await render(
      <>
        <IconButton label="A">{icon}</IconButton>
        <IconButton label="B" size="small">
          {icon}
        </IconButton>
        <IconButton label="C" size="tiny">
          {icon}
        </IconButton>
      </>,
    );
    const sizes = [...screen.container.querySelectorAll('svg')].map(
      (svg) => svg.getBoundingClientRect().width,
    );
    expect(sizes).toEqual([16, 16, 14]);
  });

  test('a button that shows a part of the page has no fill, because the part can stay open all day', async () => {
    const screen = await render(
      <IconButton label="Navigation" aria-expanded="true">
        <CloseIcon />
      </IconButton>,
    );
    expect(getComputedStyle(screen.getByRole('button').element()).backgroundColor).toBe('rgba(0, 0, 0, 0)');
  });

  test('a main button can only be red', async () => {
    const screen = await render(
      <Button variant="primary" tone="danger">
        Delete
      </Button>,
    );
    await expect.element(screen.getByRole('button')).toHaveAttribute('data-tone', 'danger');
    // An application in JavaScript can give each pair.
    const wrong = { variant: 'primary', tone: 'success' } as object;
    await screen.rerender(<Button {...wrong}>Delete</Button>);
    await expect.element(screen.getByRole('button')).not.toHaveAttribute('data-tone');
  });

  test('does not send a form if nobody asked for it', async () => {
    const screen = await render(<Button>Open</Button>);
    await expect.element(screen.getByRole('button')).toHaveAttribute('type', 'button');
  });
});

test('a part can put its small button into a corner', async () => {
  const screen = await render(
    <Banner title="Maintenance on Sunday">The service stops from 02:00 to 03:00.</Banner>,
  );
  const [banner, close] = [
    screen.container.querySelector('.nd-banner'),
    screen.container.querySelector('button'),
  ];
  const [outer, inner] = [banner?.getBoundingClientRect(), close?.getBoundingClientRect()];
  if (!outer || !inner) throw new Error('No banner');
  expect(outer.right - inner.right).toBeLessThan(16);
  expect(inner.top - outer.top).toBeLessThan(16);
});

test('the name of a button can have the number of its mark', async () => {
  const screen = await render(
    <Count count={7} tone="attention" label={false}>
      <IconButton label="Inbox, 7">
        <CloseIcon />
      </IconButton>
    </Count>,
  );
  expect(screen.container.textContent).toBe('7');
  await expect.element(page.getByRole('button')).toHaveAccessibleName('Inbox, 7');
  expect(screen.container.querySelector('.nd-count-mark')?.getAttribute('aria-hidden')).toBe('true');
});

describe('Field', () => {
  test('connects the label, the hint and the error with the control', async () => {
    const screen = await render(
      <Field label="Name" hint="Your full name" error="Write a name">
        <TextInput />
      </Field>,
    );
    const input = screen.getByRole('textbox', { name: 'Name' });
    await expect.element(input).toHaveAccessibleDescription('Write a name Your full name');
    await expect.element(input).toHaveAttribute('aria-invalid', 'true');
  });

  test('works with a control that has an id and a description of its own', async () => {
    const screen = await render(
      <>
        <p id="more">Two words</p>
        <Field label="Name" hint="Your full name">
          <TextInput id="name" aria-describedby="more" />
        </Field>
      </>,
    );
    const input = screen.getByRole('textbox', { name: 'Name' });
    await expect.element(input).toHaveAccessibleDescription('Two words Your full name');
    await screen.getByText('Name', { exact: true }).click();
    await expect.element(input).toHaveFocus();
  });
});

describe('Select', () => {
  const options = [
    { value: 'a', label: 'First' },
    { value: 'b', label: 'Second' },
    { value: 'c', label: 'Third', disabled: true },
  ] as const;

  test('gives the value that the user selects', async () => {
    const change = vi.fn<(value: 'a' | 'b' | 'c') => void>();
    const screen = await render(
      <Field label="Place">
        <Select options={options} defaultValue="a" onValueChange={change} />
      </Field>,
    );
    const select = screen.getByRole('combobox', { name: 'Place' });
    await userEvent.selectOptions(select, 'b');
    expect(change).toHaveBeenCalledExactlyOnceWith('b');
    await expect.element(select).toHaveValue('b');
  });
});

describe('Choices', () => {
  test('a press on the text changes a checkbox and a switch', async () => {
    const check = vi.fn<(checked: boolean) => void>();
    const turn = vi.fn<(checked: boolean) => void>();
    const screen = await render(
      <>
        <Checkbox onCheckedChange={check}>Passed</Checkbox>
        <Switch defaultChecked onCheckedChange={turn}>
          Retry
        </Switch>
      </>,
    );
    await screen.getByText('Passed').click();
    await screen.getByText('Retry').click();
    expect(check).toHaveBeenCalledExactlyOnceWith(true);
    expect(turn).toHaveBeenCalledExactlyOnceWith(false);
    await expect.element(screen.getByRole('switch', { name: 'Retry' })).not.toBeChecked();
  });

  test('a checkbox and a switch can have their text in a different place', async () => {
    const check = vi.fn<(checked: boolean) => void>();
    const screen = await render(
      <>
        <span id="row">Night builds</span>
        <Switch aria-labelledby="row" onCheckedChange={check} />
        {/* The area of the switch is larger than the switch. */}
        <hr />
        <Checkbox aria-label="All runs" onCheckedChange={check} />
      </>,
    );
    for (const control of [
      screen.getByRole('switch', { name: 'Night builds' }),
      screen.getByRole('checkbox', { name: 'All runs' }),
    ]) {
      check.mockClear();
      const place = control.element().closest('label') ?? document.body;
      // There is no empty text, so nothing is beside the control.
      expect(place.children).toHaveLength(1);
      const box = place.getBoundingClientRect();
      const own = control.element().getBoundingClientRect();
      // A switch is only as high as its track in the layout, and its area goes over the edges.
      const area = Number.parseFloat(getComputedStyle(place, '::after').height) || 0;
      expect(Math.min(box.width, Math.max(box.height, area))).toBeGreaterThanOrEqual(24);
      expect(own.x + own.width / 2).toBeCloseTo(box.x + box.width / 2, 0);
      // The edge around the control works too.
      await userEvent.click(place, { position: { x: 1, y: 1 } });
      expect(check).toHaveBeenCalledExactlyOnceWith(true);
    }
    await expectNoFaults();
  });

  test('a mixed checkbox stays mixed until the application changes it', async () => {
    const screen = await render(<Checkbox mixed>All</Checkbox>);
    const checkbox = screen.getByRole('checkbox');
    await expect.element(checkbox).toBePartiallyChecked();
    await checkbox.click();
    await expect.element(checkbox).toBePartiallyChecked();
    await screen.rerender(<Checkbox>All</Checkbox>);
    await expect.element(checkbox).not.toBePartiallyChecked();
  });

  test('the arrow keys move the choice of a group', async () => {
    const change = vi.fn<(value: 'graph' | 'table') => void>();
    const screen = await render(
      <Segmented label="View" options={views} defaultValue="graph" onValueChange={change} />,
    );
    // A press does not give the focus to a radio button in Safari, so set it here.
    const graph = screen.getByRole('radio', { name: 'Graph' }).element();
    if (graph instanceof HTMLElement) graph.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(change).toHaveBeenLastCalledWith('table');
    await expect.element(screen.getByRole('radio', { name: 'Table' })).toBeChecked();
  });

  test('a controlled group shows the value of the application', async () => {
    const screen = await render(
      <RadioGroup label="View" options={views} value="graph" onValueChange={() => {}} />,
    );
    await screen.getByText('Table').click();
    await expect.element(screen.getByRole('radio', { name: 'Graph' })).toBeChecked();
  });

  test('a form can read and reset a group, also after a new render', async () => {
    const group = <Segmented label="View" name="view" options={views} defaultValue="graph" />;
    const screen = await render(<form aria-label="Settings">{group}</form>);
    const form = screen.getByRole('form').element();
    if (!(form instanceof HTMLFormElement)) throw new Error('No form');
    await screen.getByRole('radio', { name: 'Table' }).click();
    expect(new FormData(form).get('view')).toBe('table');
    form.reset();
    await screen.rerender(<form aria-label="Settings">{group}</form>);
    expect(new FormData(form).get('view')).toBe('graph');
  });

  test('a disabled group gives no value to a form', async () => {
    const options = [{ value: 'a', label: 'A', disabled: false }];
    const screen = await render(
      <form aria-label="Settings">
        <RadioGroup disabled label="One" name="one" options={options} defaultValue="a" />
      </form>,
    );
    const form = screen.getByRole('form').element();
    if (!(form instanceof HTMLFormElement)) throw new Error('No form');
    expect([...new FormData(form).keys()]).toEqual([]);
  });
});

describe('Progress', () => {
  test('gives a screen reader the same part that it draws', async () => {
    const screen = await render(<Progress label="Upload" value={120} max={100} />);
    await expect.element(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  });
});

function isFolded(): boolean {
  return document.querySelector('.nd-table')?.hasAttribute('data-nd-fold') ?? false;
}

function wordsOf(element: Element): Range {
  const words = document.createRange();
  words.selectNodeContents(element);
  return words;
}

/** The cells that end outside of the box of the table. */
function cutCells(): string[] {
  const box = document.querySelector('.nd-table')?.getBoundingClientRect();
  return [...document.querySelectorAll('tbody :is(th, td)')]
    .filter((cell) => {
      const { left, right } = wordsOf(cell).getBoundingClientRect();
      return !box || left < box.left || right > box.right;
    })
    .map((cell) => cell.textContent);
}

/** The number of lines that each head of the table has. */
function headLines(): number[] {
  return [...document.querySelectorAll('thead th')].map(
    (head) => new Set([...wordsOf(head).getClientRects()].map(({ top }) => Math.round(top))).size,
  );
}

const lastLine = (): HTMLTableRowElement => {
  const last = [...document.querySelectorAll('tr')].at(-1);
  if (!last) throw new Error('No line');
  return last;
};

describe('Table', () => {
  test('hides a column that has no room and never scrolls to the side', async () => {
    await page.viewport(320, 600);
    const screen = await render(
      <Table
        caption="Runs"
        columns={[
          { key: 'id', header: 'Run', cell: (row) => row.id },
          { key: 'by', header: 'Started by', cell: () => 'Merge to main', from: 's' },
          { key: 'state', header: 'State', cell: () => <Tag tone="success">Passed</Tag> },
        ]}
        rows={[{ id: '#1482' }]}
        rowKey={(row) => row.id}
      />,
    );
    await expect.element(screen.getByText('Started by')).not.toBeVisible();
    await expect.element(screen.getByRole('rowheader', { name: '#1482' })).toBeVisible();
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
  });

  interface Use {
    model: string;
    in: number;
    out: number;
  }
  const number = (header: string, cell: (row: Use) => ReactNode): Column<Use> => ({
    key: header,
    header,
    cell,
    numeric: true,
  });
  const uses: readonly Column<Use>[] = [
    { key: 'model', header: 'Model', cell: (row) => row.model },
    number('In', (row) => row.in.toLocaleString('en')),
    number('Out', (row) => row.out.toLocaleString('en')),
    number('Cache read', () => '1,204,331'),
    number('Cache write', () => '88,120'),
    number('Reasoning', () => '12,004'),
  ];
  const models: readonly Use[] = [
    { model: 'A model with a long name', in: 1204, out: 88 },
    { model: 'Small', in: 7, out: 9 },
  ];
  const costs = (rows: readonly Use[] = models): ReactElement => (
    <Table caption="Costs" size="small" columns={uses} rows={rows} rowKey={(row) => row.model} />
  );

  test('shows each row as a group if the columns have no room, and stays a table', async () => {
    await page.viewport(330, 700);
    const screen = await render(costs());
    await expect.poll(isFolded).toBe(true);
    expect(cutCells()).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(330);
    const cells = [...document.querySelectorAll('tbody tr:first-child > *')];
    const [name, first, second, third, fourth] = cells.map((cell) => cell.getBoundingClientRect());
    // The name of the row has the complete line, and the numbers are beside each other below it.
    expect(first?.top).toBeGreaterThanOrEqual(name?.bottom ?? Infinity);
    expect(second?.top).toBe(first?.top);
    expect(third?.top).toBe(first?.top);
    expect(fourth?.top).toBeGreaterThan(third?.top ?? Infinity);
    expect(cells.map((cell) => cell.getAttribute('data-nd-name'))).toEqual([
      null,
      'In',
      'Out',
      'Cache read',
      'Cache write',
      'Reasoning',
    ]);
    await expect.element(screen.getByRole('table', { name: 'Costs' })).toBeVisible();
    await expect.element(screen.getByRole('columnheader', { name: 'Cache read' })).toBeInTheDocument();
    await expect.element(screen.getByRole('rowheader', { name: 'Small' })).toBeVisible();
    expect(screen.getByRole('cell').elements()).toHaveLength(10);
    await expectNoFaults();
  });

  test('shows the sum of all rows as a strong last line, also in a narrow place', async () => {
    setLook('transit', 'light');
    const sums: Record<string, string> = { model: 'All models', In: '1,211', Out: '97' };
    const withSum = (column: Column<Use>): Column<Use> => ({ ...column, sum: sums[column.key] });
    const columns = [
      ...uses.slice(0, 1).map(withSum),
      { key: 'share', header: 'Share', meter: true, cell: () => 'Share' },
      ...uses.slice(1).map(withSum),
    ];
    const table = (rows: readonly Use[]): ReactElement => (
      <Table caption="Costs" columns={columns} rows={rows} rowKey={(row) => row.model} />
    );
    await page.viewport(1000, 700);
    const screen = await render(table(models));
    await expect.element(screen.getByRole('rowheader', { name: 'All models' })).toBeVisible();
    expect(lastLine().textContent).toContain('1,21197');
    for (const cell of lastLine().cells) expect(getComputedStyle(cell).fontWeight).toBe('700');
    await expectNoFaults();

    await page.viewport(330, 700);
    await expect.poll(isFolded).toBe(true);
    const [name, meter, first, second] = [...lastLine().cells];
    const below = (first?.getBoundingClientRect().top ?? 0) - (name?.getBoundingClientRect().bottom ?? 0);
    // The empty meter takes no line between the name and the numbers.
    expect(below).toBeLessThan(12);
    expect(meter?.getBoundingClientRect().height).toBe(0);
    expect(first?.getAttribute('data-nd-name')).toBe('In');
    expect(second?.getAttribute('role')).toBe('cell');
    expect(getComputedStyle(name ?? lastLine()).fontWeight).toBe('700');
    await expectNoFaults();

    // Nothing has no sum.
    await screen.rerender(table([]));
    await expect.element(screen.getByText('All models')).not.toBeInTheDocument();
  });

  test('is a normal table again when it has room, and with other rows', async () => {
    await page.viewport(330, 700);
    const screen = await render(costs());
    await expect.poll(isFolded).toBe(true);
    await page.viewport(900, 700);
    await expect.poll(isFolded).toBe(false);
    expect(document.querySelector('.nd-table [role]')).toBeNull();
    await page.viewport(330, 700);
    await expect.poll(isFolded).toBe(true);
    // A new row has the names too.
    await screen.rerender(costs([...models, { model: 'New', in: 1, out: 2 }]));
    await expect
      .poll(() => document.querySelector('tbody tr:last-child td:last-child')?.getAttribute('data-nd-name'))
      .toBe('Reasoning');
    expect(isFolded()).toBe(true);
    await screen.rerender(costs([]));
    await expect.element(screen.getByText('Nothing to show.')).toBeVisible();
  });

  test('the words of the head use two lines before that', async () => {
    await page.viewport(460, 700);
    await render(costs(models.slice(1)));
    const seen: string[] = [];
    for (let width = 460; width >= 300; width -= 10) {
      await page.viewport(width, 700);
      // The browser tells the new width with its next picture.
      await new Promise((done) => {
        requestAnimationFrame(() => requestAnimationFrame(done));
      });
      expect(cutCells()).toEqual([]);
      seen.push(isFolded() ? 'groups' : Math.max(...headLines()) > 1 ? 'two lines' : 'one line');
    }
    expect(seen.filter((form, index) => form !== seen[index - 1])).toEqual([
      'one line',
      'two lines',
      'groups',
    ]);
  });

  test('a sentence in a very narrow column also makes groups', async () => {
    await page.viewport(380, 700);
    const sentence =
      'The last run of this job stopped, because the computer had no memory for it. The next one is at noon.';
    await render(
      <Table
        caption="Jobs"
        columns={[
          { key: 'a', header: 'Job', cell: (row: string) => row },
          { key: 'b', header: 'Owner', cell: () => 'Amara Diallo' },
          { key: 'c', header: 'State', cell: () => 'Stopped' },
          { key: 'd', header: 'Why', cell: () => sentence },
        ]}
        rows={['build-the-pictures', 'test']}
        rowKey={(row) => row}
      />,
    );
    await expect.poll(isFolded).toBe(true);
    expect(document.querySelector('.nd-table')?.getAttribute('data-nd-fold')).toBe('lines');
    // It is not a table for a moment when the place gets wider.
    await page.viewport(385, 700);
    await expect.poll(cutCells).toEqual([]);
    expect(isFolded()).toBe(true);
    await page.viewport(800, 700);
    await expect.poll(isFolded).toBe(false);
  });

  test('a table with two columns stays as it is, and a long word breaks', async () => {
    await page.viewport(330, 700);
    await render(
      <Table
        caption="Files"
        columns={[
          { key: 'a', header: 'File', cell: (row: string) => row },
          { key: 'b', header: 'Path', cell: () => 'a'.repeat(200) },
        ]}
        rows={['one.ts']}
        rowKey={(row) => row}
      />,
    );
    expect(cutCells()).toEqual([]);
    expect(isFolded()).toBe(false);
  });

  test('a meter has a line of its own in a narrow place, and its length is exact', async () => {
    const whole = 1000;
    const rows = [
      { id: 'large', parts: [100, 40, 860] },
      { id: 'small', parts: [9, 3, 8] },
      { id: 'none', parts: [0, 0, 0] },
    ];
    const names = ['Input', 'Output', 'Cache'] as const;
    await page.viewport(900, 700);
    await render(
      <Table
        plain
        caption="Tokens"
        columns={[
          { key: 'id', header: 'Model', cell: (row) => row.id },
          {
            key: 'share',
            header: 'Share',
            meter: true,
            cell: (row) => (
              <ShareMeter
                decorative
                tone="neutral"
                whole={whole}
                parts={names.map((label, at) => ({ label, value: row.parts[at] ?? 0 }))}
              />
            ),
          },
          ...names.map((label, at) => ({
            key: label,
            header: (
              <>
                <MeterColor tone="neutral" part={at === 0 ? 1 : at === 1 ? 2 : 3} />
                {label}
              </>
            ),
            numeric: true,
            cell: (row: (typeof rows)[number]) => (row.parts[at] ?? 0) * 1234,
          })),
        ]}
        rows={rows}
        rowKey={(row) => row.id}
      />,
    );
    const shares = (row: number): number[] => {
      const meter = document.querySelectorAll('.nd-share-meter')[row];
      const full = meter?.getBoundingClientRect().width ?? 1;
      return [...(meter?.querySelectorAll('.nd-meter-part') ?? [])].map(
        (part) => (part.getBoundingClientRect().width / full) * whole,
      );
    };
    const exact = (row: number): void => {
      const wanted = rows[row]?.parts.filter((value) => value > 0) ?? [];
      const found = shares(row);
      expect(found).toHaveLength(wanted.length);
      for (const [at, value] of wanted.entries())
        expect(Math.abs((found[at] ?? 0) - value)).toBeLessThan(0.5);
    };
    exact(0);
    exact(1);
    exact(2);
    expect(document.querySelector('.nd-share-meter')?.getBoundingClientRect().height).toBe(10);
    expect(document.querySelectorAll('thead .nd-meter-head')).toHaveLength(3);
    await expectNoFaults();
    await page.viewport(330, 700);
    await expect.poll(isFolded).toBe(true);
    const cell = document.querySelector('tbody [data-meter]');
    const row = cell?.parentElement?.getBoundingClientRect();
    expect(cell?.getBoundingClientRect().width).toBeCloseTo(row?.width ?? 0, 0);
    exact(0);
    await expectNoFaults();
  });

  test('says that it has no rows', async () => {
    const screen = await render(
      <Table
        caption="Runs"
        columns={[{ key: 'a', header: 'Run', cell: String }]}
        rows={[]}
        rowKey={String}
      />,
    );
    await expect.element(screen.getByText('Nothing to show.')).toBeVisible();
  });
});

describe('Translation', () => {
  test('gives the texts to the parts below it, also through a second one', async () => {
    const screen = await render(
      <Translation words={{ close: 'Schließen', notice: 'Hinweis' }}>
        <Translation words={{ close: 'Zu' }}>
          <Banner>Die Wartung beginnt.</Banner>
        </Translation>
      </Translation>,
    );
    await expect.element(screen.getByRole('region', { name: 'Hinweis' })).toBeVisible();
    await expect.element(screen.getByRole('button', { name: 'Zu' })).toBeVisible();
  });
});

describe('Theme', () => {
  test('a Paper part in a Transit page has nothing of Transit', async () => {
    setLook('transit', 'light');
    const screen = await render(
      <Theme look="paper">
        <Bar aria-label="Inside" />
        <Dot tone="success" label="Passed" />
      </Theme>,
    );
    const bar = screen.getByRole('banner', { name: 'Inside' }).element();
    const dot = screen.getByRole('img', { name: 'Passed' }).element();
    expect(getComputedStyle(bar).backgroundColor).toBe('rgb(234, 231, 224)');
    expect(getComputedStyle(dot).backgroundColor).toBe('rgb(42, 149, 63)');
  });

  test('a part of the page has its own look and scheme', async () => {
    setLook('paper', 'light');
    const screen = await render(
      <Theme look="transit" scheme="dark">
        <Tag tone="info">Running</Tag>
      </Theme>,
    );
    const tag = screen.getByText('Running').element();
    expect(getComputedStyle(tag).backgroundColor).toBe('rgb(75, 163, 227)');
    expect(getComputedStyle(document.body).backgroundColor).toBe('rgb(243, 241, 236)');
  });
});
