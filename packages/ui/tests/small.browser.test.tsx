import './rooms.css';
import { useRef, useState, type ReactElement } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Banner,
  Button,
  Card,
  Checkbox,
  CheckboxGroup,
  ChoiceList,
  CloseIcon,
  Count,
  Dot,
  Fold,
  IconButton,
  RadioGroup,
  Row,
  RowList,
  Select,
  ShowMore,
  Steps,
  Switch,
  Tabs,
  TextInput,
  Tile,
  TooltipProvider,
  Workspace,
  flash,
  usePanelStand,
} from '../src/index.ts';
import { expectNoFaults } from './setup.ts';

describe('a second line of a choice', () => {
  test.each([
    [
      'checkbox',
      <Checkbox key="" help="Each night at 2">
        Back up
      </Checkbox>,
    ],
    [
      'switch',
      <Switch key="" help="Each night at 2">
        Back up
      </Switch>,
    ],
  ] as const)('is the description of a %s, and not its name', async (role, part) => {
    await render(part);
    const input = page.getByRole(role);
    await expect.element(input).toHaveAccessibleName('Back up');
    await expect.element(input).toHaveAccessibleDescription('Each night at 2');
    await page.getByText('Each night at 2').click();
    await expect.element(input).toBeChecked();
    await expectNoFaults();
  });

  test('works in a group of radio buttons, and Enter confirms the choice', async () => {
    const confirm = vi.fn<(value: 'day' | 'week') => void>();
    await render(
      <RadioGroup
        aria-label="How often"
        variant="rows"
        defaultValue="day"
        onConfirm={confirm}
        options={[
          { value: 'day', label: 'Each day', help: 'At 2 in the night' },
          { value: 'week', label: 'Each week', detail: 'Mon' },
        ]}
      />,
    );
    const day = page.getByRole('radio', { name: 'Each day' });
    await expect.element(day).toHaveAccessibleDescription('At 2 in the night');
    // Safari on a Mac does not go to a radio button with the Tab key.
    await day.click();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(confirm).toHaveBeenCalledExactlyOnceWith('week');
    await expectNoFaults();
  });
});

test('CheckboxGroup keeps the order of its options', async () => {
  const change = vi.fn<(values: string[]) => void>();
  await render(
    <CheckboxGroup
      label="Parts"
      defaultValue={['c']}
      onValueChange={change}
      options={['a', 'b', 'c'].map((value) => ({ value, label: value }))}
    />,
  );
  await page.getByRole('checkbox', { name: 'a' }).click();
  expect(change).toHaveBeenLastCalledWith(['a', 'c']);
  await page.getByRole('checkbox', { name: 'c' }).click();
  expect(change).toHaveBeenLastCalledWith(['a']);
  await expect.element(page.getByRole('group', { name: 'Parts' })).toBeVisible();
});

test('a hidden option is not in the list, but can be the value', async () => {
  const screen = await render(
    <Select
      aria-label="Plan"
      defaultValue=""
      options={[
        { value: '', label: 'Select a plan', hidden: true },
        { value: 'small', label: 'Small', detail: '5 EUR each month' },
      ]}
    />,
  );
  const select = screen.container.querySelector('select');
  expect(select?.selectedOptions[0]?.textContent).toBe('Select a plan');
  expect(select?.options[0]?.hidden).toBe(true);
  expect(select?.options[1]?.textContent).toBe('Small');
});

test('Fold tells when its content is closed, and then the content is gone', async () => {
  const closed = vi.fn<() => void>();
  function Part(): ReactElement {
    const [open, setOpen] = useState(true);
    return (
      <>
        <Button aria-expanded={open} onClick={() => setOpen(!open)}>
          Details
        </Button>
        <Fold open={open} onClosed={closed}>
          <Button>Inside</Button>
        </Fold>
      </>
    );
  }
  await render(<Part />);
  await page.getByRole('button', { name: 'Details' }).click();
  await expect.element(page.getByText('Inside')).not.toBeInTheDocument();
  expect(closed).toHaveBeenCalledOnce();
  await page.getByRole('button', { name: 'Details' }).click();
  await expect.element(page.getByText('Inside')).toBeVisible();
  expect(closed).toHaveBeenCalledOnce();
});

const longText = (lines: number): ReactElement => (
  <ShowMore label="Show all" height={100}>
    {Array.from({ length: lines }, (_, line) => (
      <p key={line}>Line {line}</p>
    ))}
    <a href="#end">End</a>
  </ShowMore>
);

test('ShowMore cuts only long content, and opens for the focus', async () => {
  const screen = await render(longText(1));
  await expect.element(page.getByRole('button')).not.toBeInTheDocument();
  await screen.rerender(longText(20));
  await expect.element(page.getByRole('button', { name: 'Show all' })).toBeVisible();
  const box = screen.container.querySelector('.nd-more-box');
  expect(box?.getBoundingClientRect().height).toBe(100);
  screen.container.querySelector('a')?.focus();
  await expect.element(page.getByRole('button')).not.toBeInTheDocument();
  expect(box?.getBoundingClientRect().height).toBeGreaterThan(300);
});

test('Tile says that its picture failed, and can load it again', async () => {
  const failed = vi.fn<() => void>();
  const tile = (attempt: number): ReactElement => (
    <Tile src="data:image/png;base64,AAAA" text="N" attempt={attempt} onImageError={failed} />
  );
  const screen = await render(tile(0));
  await expect.poll(() => screen.container.textContent).toBe('N');
  expect(failed).toHaveBeenCalledOnce();
  await screen.rerender(tile(1));
  await expect.poll(() => failed.mock.calls.length).toBe(2);
});

test('a button with a count keeps its size in a row that is as wide as its content', async () => {
  const screen = await render(
    <div className="test-inline">
      <Count count={7} label={false}>
        <IconButton label="Inbox, 7">
          <CloseIcon />
        </IconButton>
      </Count>
    </div>,
  );
  expect(screen.container.querySelector('button')?.getBoundingClientRect().width).toBe(32);
});

test('a row can open a dialog, have a link as an action, and have its button on one line', async () => {
  const open = vi.fn<() => void>();
  await render(
    <RowList label="Files">
      <Row
        opens="dialog"
        expanded={false}
        onClick={open}
        more={{ text: '+3', label: '+3 people' }}
        actions={[{ label: 'Open on the web', icon: <CloseIcon />, href: '/plan', target: '_blank' }]}
      >
        plan.md
      </Row>
    </RowList>,
  );
  const main = page.getByRole('button', { name: 'plan.md' });
  await expect.element(main).toHaveAttribute('aria-haspopup', 'dialog');
  await expect.element(main).toHaveAttribute('aria-expanded', 'false');
  expect(document.querySelector('.nd-row')?.getBoundingClientRect().height).toBe(32);
  await userEvent.tab();
  await userEvent.keyboard('{ArrowRight}{ArrowRight}');
  const link = page.getByRole('link', { name: 'Open on the web' });
  await expect.element(link).toHaveFocus();
  await expect.element(link).toHaveAttribute('href', '/plan');
  expect(open).not.toHaveBeenCalled();
});

test('a list with a field starts at a row, marks the present one, and tells the highlight', async () => {
  const highlight = vi.fn<(value: string | null) => void>();
  function Search(): ReactElement {
    const field = useRef<HTMLInputElement>(null);
    return (
      <>
        <TextInput ref={field} aria-label="Search" />
        <ChoiceList
          field={field}
          label="Projects"
          options={['a', 'b', 'c'].map((value) => ({ value, label: value }))}
          start="b"
          current="c"
          onHighlight={highlight}
          onTake={vi.fn<() => void>()}
        />
      </>
    );
  }
  await render(<Search />);
  expect(highlight).toHaveBeenLastCalledWith('b');
  await page.getByRole('combobox').or(page.getByRole('textbox')).first().click();
  await userEvent.keyboard('{ArrowDown}');
  expect(highlight).toHaveBeenLastCalledWith('c');
  await expect.element(page.getByRole('option', { name: 'c' })).toHaveAttribute('aria-current', 'true');
});

test('flash lights an element one time', async () => {
  await render(<Button>Here</Button>);
  const button = page.getByRole('button').element();
  flash(button);
  expect(button.hasAttribute('data-nd-flash')).toBe(true);
  await expect.poll(() => button.hasAttribute('data-nd-flash')).toBe(false);
});

test('a lasting banner has no close button, and steps in a narrow place are one line', async () => {
  await render(
    <Banner lasting tone="warning" title="No connection">
      We try again.
    </Banner>,
  );
  await expect.element(page.getByRole('button')).not.toBeInTheDocument();
  await page.viewport(320, 700);
  await render(
    <Steps
      narrow="line"
      options={[
        { label: 'Name', state: 'done' },
        { label: 'Folder', state: 'current' },
      ]}
    />,
  );
  await expect.element(page.getByText('2 of 2: Folder')).toBeVisible();
  await expect.element(page.getByRole('listitem').filter({ hasText: 'Folder' })).toBeInTheDocument();
  await page.viewport(1024, 768);
});

test('a tab with a long label cuts it, and only then has a tooltip', async () => {
  const long = 'Which of the two databases must the new service use in production?';
  await render(
    <TooltipProvider delay={0}>
      <Tabs
        label="Questions"
        end="1 of 2 answered"
        options={[
          { value: 'a', label: 'Name', mark: <Dot tone="success" />, content: 'A' },
          { value: 'b', label: long, content: 'B' },
        ]}
      />
    </TooltipProvider>,
  );
  await expect.element(page.getByText('1 of 2 answered')).toBeVisible();
  await page.getByRole('tab', { name: 'Name' }).hover();
  await new Promise((done) => setTimeout(done, 50));
  await expect.element(page.getByRole('tooltip')).not.toBeInTheDocument();
  await page.getByRole('tab', { name: long }).hover();
  await expect.element(page.getByRole('tooltip')).toHaveTextContent(long);
  await page.getByRole('tab', { name: 'Name' }).hover();
  await expect.element(page.getByRole('tooltip')).not.toBeInTheDocument();
  expect(page.getByRole('tab', { name: long }).element().getBoundingClientRect().width).toBeLessThanOrEqual(
    256,
  );
});

test('a card for a question has its title as its name, and a mark before it', async () => {
  await render(
    <Card group title="Allow the command?" mark={<Dot tone="attention" />}>
      Text
    </Card>,
  );
  await expect.element(page.getByRole('group', { name: 'Allow the command?' })).toBeVisible();
});

function Stand(): ReactElement {
  return <output>{usePanelStand()}</output>;
}

test('the content of a workspace knows if the panel is a sheet', async () => {
  await page.viewport(1400, 700);
  await render(
    <Workspace
      panel={{ id: 'p', label: 'Details', content: <Stand />, open: true, onOpenChange: () => undefined }}
    >
      Text
    </Workspace>,
  );
  await expect.element(page.getByRole('status')).toHaveTextContent('beside');
  await page.viewport(900, 700);
  await expect.element(page.getByRole('status')).toHaveTextContent('sheet');
  await page.viewport(1024, 768);
});
