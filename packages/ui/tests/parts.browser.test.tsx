import { describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  Checkbox,
  Field,
  RadioGroup,
  Radio,
  Segment,
  Segmented,
  Select,
  Switch,
  Table,
  Tag,
  TextInput,
  Theme,
} from '../src/index.ts';
import { parts } from './parts.tsx';
import { expectNoFaults, setLook } from './setup.ts';

describe.each([
  ['paper', 'light'],
  ['paper', 'dark'],
  ['transit', 'light'],
  ['transit', 'dark'],
])('%s %s', (look, scheme) => {
  test.each(Object.entries(parts))('%s has no accessibility fault', async (_, part) => {
    setLook(look, scheme);
    await render(part);
    await expectNoFaults();
  });
});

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

  test('does not send a form if nobody asked for it', async () => {
    const screen = await render(<Button>Open</Button>);
    await expect.element(screen.getByRole('button')).toHaveAttribute('type', 'button');
  });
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

  test('a mixed checkbox stays mixed until the application changes it', async () => {
    const screen = await render(<Checkbox mixed>All</Checkbox>);
    await expect.element(screen.getByRole('checkbox')).toBePartiallyChecked();
  });

  test('the arrow keys move the choice of a group', async () => {
    const change = vi.fn<(value: string) => void>();
    const screen = await render(
      <Segmented label="View" defaultValue="graph" onValueChange={change}>
        <Segment value="graph">Graph</Segment>
        <Segment value="table">Table</Segment>
      </Segmented>,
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
      <RadioGroup label="Size" value="s">
        <Radio value="s">Small</Radio>
        <Radio value="l">Large</Radio>
      </RadioGroup>,
    );
    await screen.getByText('Large').click();
    await expect.element(screen.getByRole('radio', { name: 'Small' })).toBeChecked();
  });
});

describe('Table', () => {
  test('hides a column that has no room and never scrolls to the side', async () => {
    await page.viewport(320, 600);
    const screen = await render(
      <Table
        caption="Runs"
        columns={[
          { key: 'id', header: 'Run', cell: (row: { id: string }) => row.id },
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

describe('Theme', () => {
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
