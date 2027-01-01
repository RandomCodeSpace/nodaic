import '../src/looks/paper-fonts.css';
import '../src/looks/transit-fonts.css';
import './rooms.css';
import { useRef, useState, type ReactElement } from 'react';
import { describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Banner,
  Button,
  ButtonLink,
  Card,
  Checkbox,
  CheckboxGroup,
  ChoiceCards,
  ChoiceList,
  CloseIcon,
  Code,
  Count,
  DescriptionList,
  Dialog,
  Disclosure,
  Dot,
  FileLink,
  Fold,
  ForecastKey,
  ForecastMeter,
  Group,
  IconButton,
  Link,
  List,
  ListItem,
  Menu,
  MenuFoot,
  MenuItem,
  NavItem,
  NavList,
  Note,
  Prose,
  RadioGroup,
  Row,
  Rows,
  RowList,
  ScrollArea,
  Select,
  Separator,
  ShareMeter,
  ShowMore,
  Skeleton,
  Stack,
  Steps,
  StopTrack,
  Switch,
  Table,
  Tabs,
  Tag,
  Text,
  TextArea,
  TextInput,
  Tile,
  Tooltip,
  TooltipProvider,
  Workspace,
  flash,
  usePanelStand,
} from '../src/index.ts';
import { expectNoFaults, setLook, expectNoFaultsInAnyLook } from './setup.ts';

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
    // Safari on a Mac gives a radio button the focus only by a script.
    document.querySelector<HTMLInputElement>('input')?.focus();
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
  expect(select?.options[1]?.hidden).toBe(false);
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
  await userEvent.keyboard('{ArrowRight}');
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
  await expect.poll(() => button.hasAttribute('data-nd-flash'), { timeout: 5000 }).toBe(false);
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

test('a separator is visible in a page that gives each hr no height', async () => {
  const style = document.createElement('style');
  style.textContent = 'hr { height: 0; border-top-width: 1px; }';
  document.head.append(style);
  await render(
    <>
      <Separator />
      <Stack direction="row">
        <span>One</span>
        <Separator orientation="vertical" />
      </Stack>
    </>,
  );
  const [line, upright] = [...document.querySelectorAll('hr')].map((hr) => hr.getBoundingClientRect());
  style.remove();
  expect(line?.height).toBeGreaterThanOrEqual(1);
  expect(upright?.height).toBeGreaterThanOrEqual(16);
});

test.each([
  ['tiny', 'quiet'],
  ['small', 'quiet'],
  ['medium', 'quiet'],
  ['small', 'secondary'],
] as const)('a number on an icon button covers only the corner of the icon: %s %s', async (size, variant) => {
  await render(
    <Count count={3} label="3 new">
      <IconButton label="Messages" size={size} variant={variant}>
        <CloseIcon />
      </IconButton>
    </Count>,
  );
  const [button, icon, mark] = ['.nd-button', '.nd-icon', '.nd-count-mark'].map((name) =>
    document.querySelector(name)?.getBoundingClientRect(),
  );
  if (!button || !icon || !mark) throw new Error('No count');
  expect(mark.left).toBeGreaterThan(icon.left + icon.width / 2);
  expect(mark.left).toBeLessThan(icon.right);
  expect(mark.bottom).toBeLessThanOrEqual(icon.top + icon.height / 2);
  expect(mark.bottom).toBeGreaterThan(icon.top);
  // With its ring of 2 px, it goes at most 6 px over the button. A bar has 8 px there.
  expect(button.top - mark.top).toBeLessThanOrEqual(4);
  expect(mark.right - button.right).toBeLessThanOrEqual(size === 'tiny' ? 6 : 4);
});

function start(text: string): number {
  const range = document.createRange();
  range.selectNodeContents(page.getByText(text, { exact: true }).last().element());
  return range.getBoundingClientRect().left;
}

test('the text starts at the same place in each kind of row', async () => {
  await render(
    <>
      <Row onClick={vi.fn<() => void>()}>Row</Row>
      <ChoiceList
        label="Results"
        options={[{ value: 'a', label: 'Choice', group: 'Group of choices' }]}
        onTake={vi.fn<() => void>()}
      />
      <NavList title="Pages">
        <NavItem href="/a">Page</NavItem>
      </NavList>
      <Group title="Group">Text</Group>
    </>,
  );
  const row = start('Row');
  // The box of the list has 4 px around its rows.
  const box = document.querySelector('.nd-choices')?.getBoundingClientRect().left ?? 0;
  const inset = document.querySelector('.nd-pick')?.getBoundingClientRect().left ?? 0;
  for (const text of ['Choice', 'Group of choices']) expect(start(text) - (inset - box)).toBeCloseTo(row, 0);
  for (const text of ['Pages', 'Page', 'Group']) expect(start(text)).toBeCloseTo(row, 0);
});

test('a link to a new tab gives the other page nothing', async () => {
  await render(
    <>
      <Row href="https://example.com/" target="_blank">
        One
      </Row>
      <ButtonLink href="https://example.com/" target="_blank">
        Two
      </ButtonLink>
      <Link href="https://example.com/" target="_blank">
        Three
      </Link>
    </>,
  );
  for (const link of document.querySelectorAll('a')) expect(link.rel).toBe('noopener noreferrer');
});

interface Style {
  blockSize?: string;
  inlineSize?: string;
  maxBlockSize?: string;
  display?: string;
  flexDirection?: string;
}

const column: Style = { display: 'flex', flexDirection: 'column' };

function Sized({ style, children }: { style: Style; children: ReactElement }): ReactElement {
  const ref = (element: HTMLElement | null): void => {
    if (element) Object.assign(element.style, style);
  };
  return <div ref={ref}>{children}</div>;
}

function heightOf(selector: string): number {
  return document.querySelector(selector)?.getBoundingClientRect().height ?? 0;
}

test('the content of tabs fills the rest of a place, and scrolls there', async () => {
  const tabs = (
    <Tabs
      fill
      label="Parts"
      options={[
        { value: 'a', label: 'Long', content: Array.from({ length: 60 }, (_, at) => <p key={at}>Line</p>) },
        { value: 'b', label: 'Short', content: <p>Text</p> },
      ]}
    />
  );
  for (const [style, least, most] of [
    [{ blockSize: '240px' }, 60, 120],
    [{ ...column, blockSize: '240px' }, 240, 240],
    [{ ...column, maxBlockSize: '240px' }, 60, 120],
  ] as const) {
    const screen = await render(<Sized style={style}>{tabs}</Sized>);
    expect(heightOf('.nd-tabs')).toBe(240);
    const panel = page.getByRole('tabpanel').element();
    expect(panel.scrollHeight).toBeGreaterThan(panel.clientHeight + 100);
    const top = document.querySelector('.nd-tabs')?.getBoundingClientRect().top ?? Number.NaN;
    expect(panel.getBoundingClientRect().bottom - top).toBeCloseTo(240, 0);
    await page.getByRole('tab', { name: 'Short' }).click();
    // The old view goes away one frame later.
    await expect.poll(() => heightOf('.nd-tabs')).toBeLessThanOrEqual(most);
    expect(heightOf('.nd-tabs')).toBeGreaterThanOrEqual(least);
    await screen.unmount();
  }
});

test('tabs in one line keep the chosen tab in view, and mark the side with more', async () => {
  const options = Array.from({ length: 12 }, (_, at) => ({
    value: String(at),
    label: `Question ${String(at + 1)}`,
    content: <p>Text {at + 1}</p>,
  }));
  await render(
    <Sized style={{ ...column, inlineSize: '320px', maxBlockSize: '300px' }}>
      <Tabs fill label="Questions" options={options} />
    </Sized>,
  );
  const row = page.getByRole('tablist').element();
  const inView = (name: string): boolean => {
    const [tab, room] = [page.getByRole('tab', { name, exact: true }).element(), row].map((element) =>
      element.getBoundingClientRect(),
    );
    return (
      tab !== undefined && room !== undefined && tab.left >= room.left - 1 && tab.right <= room.right + 1
    );
  };
  expect(row.getBoundingClientRect().height).toBeLessThan(60);
  await expect.poll(() => row.hasAttribute('data-more-right')).toBe(true);
  expect(row.hasAttribute('data-more-left')).toBe(false);
  expect(inView('Question 12')).toBe(false);
  document.querySelector<HTMLElement>('[role="tab"]')?.focus();
  await userEvent.keyboard('{End}');
  await expect.poll(() => inView('Question 12')).toBe(true);
  await expect.poll(() => row.hasAttribute('data-more-right')).toBe(false);
  expect(row.hasAttribute('data-more-left')).toBe(true);
  await expectNoFaults();
});

test('a disclosure has a fact at its end, and a share meter keeps its mark in the bar', async () => {
  await render(
    <>
      <Disclosure summary="Copies" end="310 GB">
        Text
      </Disclosure>
      <ShareMeter
        label="Disk"
        limit={400}
        parts={[
          { label: 'Copies', value: 310, tone: 'danger' },
          { label: 'Free', value: 202, free: true },
        ]}
      />
    </>,
  );
  // WebKit says that a text in the line of a closed part is not visible.
  expect(page.getByText('310 GB').element().getBoundingClientRect().width).toBeGreaterThan(20);
  const [bar, mark, free] = ['.nd-share-meter', '.nd-meter-pin', '[data-free]'].map((name) =>
    document.querySelector(name)?.getBoundingClientRect(),
  );
  if (!bar || !mark || !free) throw new Error('No meter');
  expect(mark.left - bar.left).toBeCloseTo((bar.width * 400) / 512, -1);
  expect(mark.height).toBeLessThan(20);
  expect(free.width).toBeCloseTo((bar.width * 202) / 512, -1);
});

test('a field for code does not change what the user writes', async () => {
  await render(
    <>
      <TextInput code aria-label="Path" />
      <TextArea code aria-label="Script" />
    </>,
  );
  for (const field of document.querySelectorAll('input, textarea')) {
    expect(getComputedStyle(field).fontFamily).toMatch(/mono/i);
    expect(field.getAttribute('spellcheck')).toBe('false');
  }
});

test('a list of the system has the detail behind the label', async () => {
  await render(
    <Select
      aria-label="Plan"
      options={[
        { value: 'a', label: 'Small', detail: '4 EUR' },
        { value: 'b', label: 'Large' },
      ]}
    />,
  );
  const own = CSS.supports('appearance', 'base-select');
  const texts = [...document.querySelectorAll('option')].map((option) => option.textContent);
  expect(texts).toEqual([own ? 'Small' : 'Small – 4 EUR', 'Large']);
});

test('an action of a row in a tooltip still shows its own name', async () => {
  await render(
    <Tooltip text="The complete path of the file">
      <Row
        onClick={vi.fn<() => void>()}
        actions={[{ label: 'Remove', icon: <CloseIcon />, onClick: vi.fn<() => void>() }]}
      >
        plan.md
      </Row>
    </Tooltip>,
  );
  await expect.element(page.getByRole('button', { name: 'Remove' })).toHaveAttribute('title', 'Remove');
});

function Files(): ReactElement {
  const [open, setOpen] = useState(false);
  const run = (): void => setOpen(true);
  return (
    <Row
      onClick={vi.fn<() => void>()}
      {...(open ? {} : { more: { text: '+3', label: '+3 files', onClick: run } })}
      actions={open ? [] : [{ label: 'Stop', icon: <CloseIcon />, onClick: run }]}
    >
      plan.md
    </Row>
  );
}

test('a button that goes away with the focus gives it to its row', async () => {
  for (const name of ['+3 files', 'Stop']) {
    const screen = await render(<Files />);
    const button = page.getByRole('button', { name }).element();
    if (button instanceof HTMLElement) button.focus();
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByRole('button', { name: 'plan.md' })).toHaveFocus();
    await screen.unmount();
  }
});

// Without a class, and with its own size
const foreign = (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
    <path d="M4 4h16v16H4z" />
  </svg>
);

test('an icon of a different library has the size of our icons', async () => {
  await render(
    <>
      <Note title="Note" icon={foreign}>
        Text
      </Note>
      <Tag>{foreign} Tag</Tag>
      <Button>{foreign} Button</Button>
      <Row mark={foreign} onClick={vi.fn<() => void>()}>
        Row
      </Row>
      <Tabs label="Tabs" options={[{ value: 'a', label: 'Tab', mark: foreign, content: 'Text' }]} />
      <Group title="Group" mark={foreign} />
      <Card title="Card" mark={foreign} />
      <NavList title="Pages">
        <NavItem href="/a" mark={foreign}>
          Page
        </NavItem>
      </NavList>
      <List compact>
        <ListItem title="Item" mark={foreign} />
      </List>
      <ChoiceCards aria-label="Cards" options={[{ value: 'a', label: 'Choice', icon: foreign }]} />
      <FileLink path="src/a.ts" icon={foreign} />
      <Tile icon={foreign} />
    </>,
  );
  const sizes = [...document.querySelectorAll('svg[width="24"]')].map((svg) => {
    const { width, height } = svg.getBoundingClientRect();
    return Math.max(width, height);
  });
  expect(sizes).toHaveLength(12);
  expect(Math.max(...sizes)).toBeLessThanOrEqual(16);
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(10);
  // It stands beside the title, and not above it.
  const [mark, title] = ['.nd-note svg', '.nd-note-title > span'].map((part) =>
    document.querySelector(part)?.getBoundingClientRect(),
  );
  if (!mark || !title) throw new Error('No note');
  expect(Math.abs(mark.top + mark.height / 2 - (title.top + title.height / 2))).toBeLessThan(2);
});

/** The middle of the first line of a text */
function middle(element: Element | null): number {
  const range = document.createRange();
  if (element) range.selectNodeContents(element);
  const box = range.getClientRects()[0];
  return box ? box.top + box.height / 2 : NaN;
}

test('the marks of a compact list follow the first line of a larger text', async () => {
  const text = (
    <Prose size="large">
      <p>The first line of a large text</p>
    </Prose>
  );
  await render(
    <>
      <List compact marks="word">
        <ListItem title={text} mark={<Tag>High</Tag>} actions={<span data-end="">12</span>} />
        <ListItem title="A small text" mark={<Tag>Low</Tag>} actions={<span data-end="">3</span>} />
      </List>
      <DescriptionList compact items={[{ key: 'name', label: 'Name', value: text }]} />
    </>,
  );
  for (const item of document.querySelectorAll('.nd-list-item')) {
    const line = middle(item.querySelector('p') ?? item.querySelector('.nd-list-title'));
    expect(Math.abs(middle(item.querySelector('.nd-tag')) - line)).toBeLessThan(1.6);
    expect(Math.abs(middle(item.querySelector('[data-end]')) - line)).toBeLessThan(1.6);
  }
  expect(
    Math.abs(middle(document.querySelector('dt')) - middle(document.querySelector('dd p'))),
  ).toBeLessThan(2);
});

test('a note in a text has the size of the text', async () => {
  await render(
    <Prose size="large">
      <Note title="Warning">
        <p>Text</p>
      </Note>
    </Prose>,
  );
  const text = document.querySelector('.nd-note p');
  if (!text) throw new Error('No note');
  expect(getComputedStyle(text).fontSize).toBe('15px');
});

test('a long title of a card breaks in its place, and a small button stays beside it', async () => {
  const title = 'Runs of each week, with the faults and with what ran again';
  const more = (
    <IconButton label="More">
      <CloseIcon />
    </IconButton>
  );
  await page.viewport(390, 700);
  await render(
    <>
      <Card title={title} aside={more} />
      <Card title={title} mark={<Dot />} aside={more} />
      <Card title={title} aside={<Button>Show all runs of the last year</Button>} />
    </>,
  );
  const boxes = [...document.querySelectorAll('.nd-card-head')].map((head) => {
    const [name, end] = [...head.children].map((part) => part.getBoundingClientRect());
    return name !== undefined && end !== undefined && end.top < name.bottom;
  });
  await page.viewport(1024, 768);
  // Only the wide button has a line of its own.
  expect(boxes).toEqual([true, true, false]);
});

test('buttons of a row can always be visible, beside the fact at the end', async () => {
  await render(
    <Row
      onClick={vi.fn<() => void>()}
      end="14:02"
      actionsShow="always"
      actions={[{ label: 'Remove', icon: <CloseIcon />, onClick: vi.fn<() => void>() }]}
    >
      plan.md
    </Row>,
  );
  await userEvent.hover(document.documentElement, { position: { x: innerWidth - 2, y: innerHeight - 2 } });
  const [end, actions] = ['.nd-row-end', '.nd-row-actions'].map((name) => document.querySelector(name));
  if (!end || !actions) throw new Error('No row');
  expect(getComputedStyle(actions).opacity).toBe('1');
  expect(getComputedStyle(end).opacity).toBe('1');
  expect(end.getBoundingClientRect().right).toBeLessThanOrEqual(actions.getBoundingClientRect().left);
});

const color = (element: Element | null | undefined): string =>
  element ? getComputedStyle(element).backgroundColor : '';

test('the key of a forecast has the colors of its meter, and an amount that is too large has a mark', async () => {
  await render(
    <>
      <ForecastMeter label="Budget" used={40} forecast={130} expected={50} tone="warning" />
      <ForecastKey used="Used 40" forecast="At the end 130" expected="By now 50" tone="warning" />
    </>,
  );
  const [used, forecast, expected] = document.querySelectorAll('.nd-meter-word');
  expect(color(used?.querySelector('.nd-meter-color'))).toBe(color(document.querySelector('[data-used]')));
  expect(color(forecast?.querySelector('.nd-meter-color'))).toBe(
    color(document.querySelector('.nd-forecast-track [data-forecast]')),
  );
  expect(expected?.querySelector('.nd-meter-pin')).not.toBeNull();
  expect(document.querySelector('.nd-forecast-track')?.hasAttribute('data-over')).toBe(true);
});

test('a compact list puts the value below its name in a narrow place', async () => {
  const items = [{ key: 'a', label: 'Branch', value: 'main' }];
  for (const [width, below] of [
    ['400px', false],
    ['200px', true],
  ] as const) {
    const screen = await render(
      <Sized style={{ inlineSize: width }}>
        <DescriptionList compact items={items} />
      </Sized>,
    );
    const [name, value] = ['dt', 'dd'].map((part) => document.querySelector(part)?.getBoundingClientRect());
    expect((value?.top ?? 0) >= (name?.bottom ?? 0) - 1).toBe(below);
    await screen.unmount();
  }
});

test('a small table has low rows', async () => {
  await render(
    <Table
      size="small"
      caption="Runs"
      columns={[{ key: 'name', header: 'Name', cell: (row: { name: string }) => row.name }]}
      rows={[{ name: 'Build' }]}
      rowKey={(row) => row.name}
    />,
  );
  expect(document.querySelector('tbody tr')?.getBoundingClientRect().height).toBeLessThanOrEqual(27);
});

test('an item of a menu can be a link, and its icon has the size of our icons', async () => {
  const pressed = vi.fn<() => void>();
  await render(
    <Menu defaultOpen trigger={<Button>File</Button>}>
      <MenuItem
        href="#saved"
        target="_blank"
        icon={
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
            <path d="M4 4h16v16H4z" />
          </svg>
        }
        hint="when it is done"
        onClick={(event) => {
          event.preventDefault();
          pressed();
        }}
      >
        Save
      </MenuItem>
      <MenuItem href="javascript:alert(1)">Run</MenuItem>
      <MenuItem href="/a" disabled reason="You are offline.">
        Open
      </MenuItem>
    </Menu>,
  );
  // The code of an open menu comes after the page.
  await expect.element(page.getByRole('menuitem', { name: /^Save/ })).toBeVisible();
  const item = page.getByRole('menuitem', { name: /^Save/ }).element();
  expect([item.tagName, item.getAttribute('href'), item.getAttribute('rel')]).toEqual([
    'A',
    '#saved',
    'noopener noreferrer',
  ]);
  expect(item.querySelector('svg')?.getBoundingClientRect().width).toBe(16);
  // A short hint is never cut.
  const hint = item.querySelector('.nd-menu-hint');
  expect(hint?.scrollWidth).toBeLessThanOrEqual(hint?.clientWidth ?? 0);
  for (const name of [/^Run/, /^Open/])
    expect(page.getByRole('menuitem', { name }).element().hasAttribute('href')).toBe(false);
  await userEvent.keyboard('{Home}{Enter}');
  expect(pressed).toHaveBeenCalledOnce();
  await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
});

test('the foot of a long menu stays in view, and the focus never comes below it', async () => {
  await page.viewport(700, 420);
  await render(
    <Menu defaultOpen trigger={<Button>Printer</Button>}>
      {Array.from({ length: 30 }, (_, at) => (
        <MenuItem key={String(at)}>Printer {at + 1}</MenuItem>
      ))}
      <MenuFoot>
        <StopTrack
          label="Quality"
          ends={['Faster', 'Better']}
          options={[
            { value: 'a', label: 'Draft' },
            { value: 'b', label: 'Photo' },
          ]}
        />
      </MenuFoot>
    </Menu>,
  );
  const foot = document.querySelector('.nd-menu-foot');
  const list = document.querySelector('.nd-menu');
  if (!foot || !list) throw new Error('No menu');
  const inView = (): boolean =>
    Math.abs(foot.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom) <= 2;
  expect(inView()).toBe(true);
  for (let step = 0; step < 14; step += 1) await userEvent.keyboard('{ArrowDown}');
  const now = document.activeElement?.getBoundingClientRect();
  expect(now?.bottom).toBeLessThanOrEqual(foot.getBoundingClientRect().top + 1);
  expect(inView()).toBe(true);
  await expect.element(page.getByText('Faster')).toBeVisible();
  await page.viewport(1024, 768);
});

test('one token moves all windows and popups to a higher layer', async () => {
  document.documentElement.style.setProperty('--nd-layer', '200');
  await render(
    <Dialog defaultOpen title="Name" trigger={<Button>Open</Button>}>
      Text
    </Dialog>,
  );
  await expect.element(page.getByRole('dialog')).toBeVisible();
  const layers = [...document.querySelectorAll('.nd-backdrop, .nd-modal')].map(
    (part) => getComputedStyle(part).zIndex,
  );
  document.documentElement.style.removeProperty('--nd-layer');
  expect(layers).toContain('200');
  expect(layers).not.toContain('10');
});

test('a row shows a long title in full, and a screen reader hears the detail before the fact at the end', async () => {
  const title =
    'A name that is much longer than its place, and that says which copy of the plan it is. '.repeat(3);
  const row = (wrap: boolean | 'all'): ReactElement => (
    <div ref={(element) => element?.style.setProperty('width', '240px')}>
      <Row onClick={vi.fn<() => void>()} wrap={wrap} detail="Waits for you" end="14:02" detailEnd="3 files">
        {title}
      </Row>
    </div>
  );
  const screen = await render(row(true));
  const shown = document.querySelector('.nd-row-title');
  if (!shown) throw new Error('No title');
  expect(shown.scrollHeight).toBeGreaterThan(shown.clientHeight);
  await screen.rerender(row('all'));
  expect(shown.scrollHeight).toBeLessThanOrEqual(shown.clientHeight + 1);
  await expect
    .element(page.getByRole('button'))
    .toHaveAccessibleName(`${title.trim()} Waits for you 14:02 3 files`);
  await expectNoFaults();
});

test('a link without an address is a button that breaks with its sentence', async () => {
  const press = vi.fn<() => void>();
  await render(
    <p ref={(element) => element?.style.setProperty('width', '160px')}>
      The report is complete.{' '}
      <Link onClick={press}>Open the report with all its parts and all its pictures</Link> now.
    </p>,
  );
  const link = page.getByRole('button', { name: /Open the report/ });
  expect(link.element().getClientRects().length).toBeGreaterThan(1);
  await link.click({ position: { x: 4, y: 4 } });
  await userEvent.keyboard('{Enter}');
  await userEvent.keyboard(' ');
  expect(press).toHaveBeenCalledTimes(3);
  await expectNoFaults();
});

test('an icon in a link stays in its line if the page makes each drawing a block', async () => {
  const reset = document.createElement('style');
  reset.textContent = '@layer base { svg { display: block; vertical-align: middle } }';
  document.head.prepend(reset);
  await render(
    <p>
      Read <Button variant="link">{foreign}the plan</Button> or{' '}
      <Link href="https://example.com" external>
        the site
      </Link>
      .
    </p>,
  );
  const text = document.querySelector('p');
  if (!text) throw new Error('No text');
  expect(text.getBoundingClientRect().height).toBeLessThan(30);
  reset.remove();
});

const colorOf = (name: string): string => {
  const found = [...document.querySelectorAll('.nd-link, .nd-button')].find(
    (one) => one.textContent === name,
  );
  if (!found) throw new Error(`No ${name}`);
  return getComputedStyle(found).color;
};

test.each(['paper', 'transit'])(
  'a quiet link has the color of a quiet button with the same tone: %s',
  async (look) => {
    // The mouse can still be where a different test left it, and a link below it has its hover color.
    document.documentElement.style.pointerEvents = 'none';
    onTestFinished(() => {
      document.documentElement.style.pointerEvents = '';
      setLook('paper', 'light');
    });
    const tones = ['neutral', 'info', 'success', 'warning', 'danger'] as const;
    await render(
      <Stack>
        {tones.map((tone) => (
          <p key={tone}>
            <Link quiet tone={tone} href="#log">
              {`${tone} link`}
            </Link>
            <Link quiet tone={tone} onClick={() => undefined}>
              {`${tone} press`}
            </Link>
            <Button variant="quiet" tone={tone}>
              {`${tone} button`}
            </Button>
          </p>
        ))}
      </Stack>,
    );
    for (const scheme of ['light', 'dark']) {
      setLook(look, scheme);
      for (const tone of tones) {
        await expect.poll(() => colorOf(`${tone} link`), { message: tone }).toBe(colorOf(`${tone} button`));
        expect(colorOf(`${tone} press`), tone).toBe(colorOf(`${tone} button`));
      }
      expect(new Set(tones.map((tone) => colorOf(`${tone} link`))).size).toBe(tones.length);
      await expectNoFaults();
    }
  },
);

test('a complete card presses the link in its title, and a button in it works alone', async () => {
  const [open, remove] = [vi.fn<() => void>(), vi.fn<() => void>()];
  await render(
    <Card
      title="Harbor"
      onClick={open}
      aside={
        <IconButton label="Hide" onClick={remove}>
          <CloseIcon />
        </IconButton>
      }
    >
      <Text>Four services and no fault.</Text>
      <Link href="#log">The log</Link>
    </Card>,
  );
  const card = document.querySelector('.nd-card');
  if (!card) throw new Error('No card');
  await page.elementLocator(card).click({ position: { x: 30, y: card.clientHeight - 6 } });
  await page.getByText('Four services and no fault.').click({ force: true });
  expect(open).toHaveBeenCalledTimes(2);
  await page.getByRole('button', { name: 'Hide' }).click();
  await page.getByRole('link', { name: 'The log' }).click();
  expect(remove).toHaveBeenCalledOnce();
  expect(open).toHaveBeenCalledTimes(2);
  await expect.element(page.getByRole('heading')).toHaveTextContent('Harbor');
  const cover = page.getByRole('button', { name: 'Harbor' }).element();
  if (!(cover instanceof HTMLElement)) throw new Error('No button');
  cover.focus();
  await userEvent.keyboard('{Enter}');
  expect(open).toHaveBeenCalledTimes(3);
  await expectNoFaults();
});

test('a scroll area without a surface has a soft edge at the side with more', async () => {
  await render(
    <ScrollArea label="Notes" fade>
      {Array.from({ length: 40 }, (_, at) => (
        <p key={at}>Note {at}</p>
      ))}
    </ScrollArea>,
  );
  const area = document.querySelector('.nd-scroll-area');
  if (!area) throw new Error('No area');
  expect(getComputedStyle(area).backgroundImage).toBe('none');
  if (!CSS.supports('animation-timeline: scroll()')) return;
  const edge = (name: string): number =>
    Number.parseFloat(getComputedStyle(area).getPropertyValue(`--nd-fade-${name}`));
  await expect.poll(() => edge('end')).toBeGreaterThan(24);
  expect(edge('start')).toBe(0);
  area.scrollTop = area.scrollHeight;
  await expect.poll(() => edge('end')).toBe(0);
  expect(edge('start')).toBeGreaterThan(24);
  const last = [...area.querySelectorAll('p')].at(-1)?.getBoundingClientRect();
  // The last row stands free of the edge, and not far from it.
  const free = area.getBoundingClientRect().bottom - (last?.bottom ?? 0);
  expect(free).toBeGreaterThanOrEqual(8);
  expect(free).toBeLessThan(26);
});

const wait = (time: number): Promise<void> => new Promise((done) => setTimeout(done, time));

test('flash stays for a moment, and a second call starts the time again', async () => {
  document.documentElement.dataset['ndMotion'] = 'none';
  await render(<Button>Here</Button>);
  const button = document.querySelector('button');
  if (!button) throw new Error('No button');
  const light = (): number => Number(getComputedStyle(button, '::after').opacity);
  flash(button);
  expect(light()).toBeCloseTo(0.5, 2);
  expect(button.getAnimations({ subtree: true })).toEqual([]);
  await wait(900);
  flash(button);
  await wait(900);
  expect(button.dataset['ndFlash']).toBe('');
  await expect.poll(() => button.dataset['ndFlash'], { timeout: 2000 }).toBeUndefined();
  delete document.documentElement.dataset['ndMotion'];
});

test('flash lights a complete row of a table', async () => {
  await render(
    <table>
      <tbody>
        <tr>
          <td>Build</td>
          <td>Passed</td>
        </tr>
      </tbody>
    </table>,
  );
  const row = document.querySelector('tr');
  if (!row) throw new Error('No row');
  flash(row);
  const light = document
    .getAnimations()
    .find(({ effect }) => effect instanceof KeyframeEffect && effect.pseudoElement === '::after');
  light?.pause();
  const style = getComputedStyle(row, '::after');
  expect(Number.parseFloat(style.inlineSize)).toBeCloseTo(row.getBoundingClientRect().width, -1);
  expect(Number.parseFloat(style.blockSize)).toBeCloseTo(row.getBoundingClientRect().height, -1);
  light?.finish();
  await expect.poll(() => row.hasAttribute('data-nd-flash'), { timeout: 5000 }).toBe(false);
});

test.each([
  ['the name of a button', false],
  ['a mark that explains', true],
])('Escape closes the tip and goes on to the dialog, but not from a mark: %s', async (_, explains) => {
  await render(
    <Dialog title="Rename" trigger={<Button>Open</Button>}>
      <Tooltip text="It copies the name" openOnPress={explains}>
        <IconButton label="Copy">
          <CloseIcon />
        </IconButton>
      </Tooltip>
    </Dialog>,
  );
  await page.getByRole('button', { name: 'Open' }).click();
  await page.getByRole('button', { name: 'Copy' }).hover();
  await expect.element(page.getByRole('tooltip')).toBeVisible();
  await userEvent.keyboard('{Escape}');
  await expect.element(page.getByRole('tooltip')).not.toBeInTheDocument();
  if (explains) {
    await expect.element(page.getByRole('dialog')).toBeVisible();
    await userEvent.keyboard('{Escape}');
  }
  await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
});

const placeOf = (selector: string): number[] => {
  const box = document.querySelector(selector)?.getBoundingClientRect();
  return [box?.left ?? -1, box?.top ?? -1, box?.width ?? -1];
};

test('the rows of a list come at the place of their skeleton', async () => {
  const screen = await render(<Skeleton size="row" tile lines={3} />);
  const [tile, line, row] = [
    placeOf('.nd-skeleton-line'),
    placeOf('.nd-skeleton-line:nth-child(2)'),
    placeOf('.nd-skeleton-row'),
  ];
  const height = document.querySelector('.nd-skeleton')?.getBoundingClientRect().height;
  const rows = ['a', 'b', 'c'].map((id) => ({
    id,
    title: 'Row',
    detail: 'Words',
    tile: { text: 'R', series: 1 } as const,
  }));
  await screen.rerender(<Rows label="Threads" fits rows={rows} />);
  expect(placeOf('.nd-items-tile')).toEqual(tile);
  expect(placeOf('.nd-items-row')).toEqual(row);
  expect(placeOf('.nd-items-name')[0]).toBe(line[0]);
  expect(document.querySelector('.nd-items')?.getBoundingClientRect().height).toBe(height);
});

test('a skeleton fills its place', async () => {
  await render(
    <div ref={(element) => element?.style.setProperty('height', '200px')}>
      <Skeleton size="block" />
    </div>,
  );
  expect(document.querySelector('.nd-skeleton-line')?.getBoundingClientRect().height).toBe(200);
});

const invitations = (chosen: boolean): ReactElement => (
  <List>
    <ListItem title="One" />
    <ListItem title="Two" chosen={chosen} />
  </List>
);

test('a chosen item of a list has a surface and a line, and its text keeps its place', async () => {
  const screen = await render(invitations(false));
  const place = (): number => screen.getByText('Two').element().getBoundingClientRect().left;
  const before = place();
  await screen.rerender(invitations(true));
  expect(place()).toBe(before);
  const item = document.querySelector('[aria-current="true"]');
  if (!item) throw new Error('No item');
  expect(getComputedStyle(item).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
  expect(getComputedStyle(item, '::before').inlineSize).toBe('3px');
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(innerWidth);
  await expectNoFaults();
});

test('a very small part of a share meter is still visible', async () => {
  await render(
    <ShareMeter
      label="Calls"
      parts={[
        { label: 'Passed', value: 1999, tone: 'success' },
        { label: 'Failed', value: 1, tone: 'danger' },
        { label: 'Skipped', value: 0 },
      ]}
    />,
  );
  const widths = [...document.querySelectorAll('.nd-share-track > .nd-meter-part')].map(
    (part) => part.getBoundingClientRect().width,
  );
  expect(widths[1]).toBe(2);
  expect(widths[2]).toBeLessThan(0.5);
});

test.each(
  ['paper', 'transit'].flatMap((look) =>
    (['s', 'm', 'l', 'prose', 'prose large'] as const).map((size) => ({ look, size })),
  ),
)('a FileLink has the box of `Code` beside it: $look, $size', async ({ look, size }) => {
  setLook(look, 'light');
  await page.viewport(1200, 700);
  const long = 'packages/server/src/components/session-store.ts';
  const words = (
    <>
      <Code>pnpm build</Code> <FileLink path="src/app.ts" lines="25" href="/a" />{' '}
      <FileLink path="src/app.ts" onClick={() => undefined} /> <FileLink path={long} href="/b" />{' '}
      <FileLink path="src/app.ts" missing /> <FileLink path="a.ts" label="the report" href="/c" />
    </>
  );
  await render(
    size === 'prose' || size === 'prose large' ? (
      <Prose size={size === 'prose' ? 'medium' : 'large'}>
        <p>{words}</p>
      </Prose>
    ) : (
      <Text size={size}>{words}</Text>
    ),
  );
  await document.fonts.ready;
  const grounds = [...document.querySelectorAll('.nd-code, .nd-file-link-short, .nd-file-link-box')];
  const boxes = grounds.map((part) => part.getBoundingClientRect());
  const code = boxes[0] ?? new DOMRect();
  expect(boxes).toHaveLength(6);
  // The last one has words, in the font of the text.
  for (const [at, ground] of boxes.entries()) {
    // Firefox on Linux puts a box in a line on half a pixel.
    const most = at === 5 ? 1.1 : 0.6;
    expect(Math.abs(ground.top - code.top), `top of ${String(at)}`).toBeLessThanOrEqual(most);
    expect(Math.abs(ground.bottom - code.bottom), `bottom of ${String(at)}`).toBeLessThanOrEqual(most);
  }
  const corners = grounds.map((part) => getComputedStyle(part).borderTopLeftRadius);
  expect(new Set(corners).size).toBe(1);
});

test('a line can have a tone, and its text at the start', async () => {
  const { container } = await render(
    <>
      <Separator>or</Separator>
      <Separator tone="danger" align="start">
        This part goes away
      </Separator>
    </>,
  );
  const [plain, danger] = [...container.querySelectorAll('.nd-separator')].map((line) => ({
    before: Number.parseFloat(getComputedStyle(line, '::before').inlineSize),
    color: getComputedStyle(line).color,
  }));
  expect(danger?.before).toBe(24);
  expect(plain?.before).toBeGreaterThan(100);
  expect(danger?.color).not.toBe(plain?.color);
  await expectNoFaultsInAnyLook();
});

test('a compact list has rows of 28 px, and with `tight` of 24 px, or of 28 px with their line', async () => {
  for (const [compact, lines, height] of [
    [true, false, 28],
    ['tight', false, 24],
    ['tight', true, 28],
  ] as const) {
    const screen = await render(
      <List compact={compact} lines={lines}>
        <ListItem title="claim.go" />
        <ListItem title="queue.go" />
      </List>,
    );
    expect(screen.container.querySelector('.nd-list-item + *')?.getBoundingClientRect().height).toBe(height);
    await screen.unmount();
  }
});
