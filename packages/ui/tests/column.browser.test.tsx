// The parts of a narrow column: a page with its head, counts that filter, and choices in columns.
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  ChangedFiles,
  CheckboxGroup,
  CountFilter,
  Dialog,
  Group,
  IconButton,
  Menu,
  MenuItem,
  Pane,
  PanePage,
  RadioGroup,
  Rows,
  SearchIcon,
  TaskList,
  TextInput,
  type CountOption,
} from '../src/index.ts';
import './column.css';
import { expectNoFaults, expectNoFaultsInAnyLook, setLook } from './setup.ts';

const nothing = (): void => undefined;
const button = (name: string) => page.getByRole('button', { name, exact: true });
const boxOf = (selector: string): DOMRect => {
  const element = document.querySelector(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element.getBoundingClientRect();
};

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(700, 700);
});
afterEach(() => {
  document.documentElement.removeAttribute('dir');
});

/** All parts of a column, one below the other */
const list = (count: number): ReactElement => (
  <Pane label="Work" className="column-pane">
    <PanePage title="Agents" onBack={nothing}>
      <CountFilter label="Show only" options={[{ value: 'work', label: 'running', count: 4 }]} />
      <Rows
        label="Agents"
        fits
        rows={Array.from({ length: count }, (_, at) => ({
          id: String(at),
          title: `Agent ${String(at)}`,
        }))}
        defaultOpened="0"
        contentOf={() => 'The task'}
      />
      <TaskList
        label="Tasks"
        tasks={Array.from({ length: 12 }, (_, at) => ({
          id: String(at),
          title: `Task ${String(at)}`,
          state: 'open',
        }))}
        defaultOpened="0"
        contentOf={() => 'The content'}
      />
      <ChangedFiles
        label="Changes"
        files={[{ path: 'readme.md', added: 1, removed: 0 }]}
        filterLabel="Filter by path"
        current="readme.md"
        onOpen={nothing}
      />
    </PanePage>
  </Pane>
);

/** The page takes the place of its opener, or stands beside it. */
function Column({ stays = false }: { stays?: boolean }): ReactElement {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const own = (
    <Button ref={opener} onClick={() => setOpen(true)}>
      All agents
    </Button>
  );
  return (
    <Pane label="Work" className="column-pane">
      {open && !stays ? null : own}
      {open ? (
        <PanePage
          title="Agents"
          opener={stays ? undefined : opener}
          onBack={() => setOpen(false)}
          tools={
            <IconButton label="Search" size="small">
              <SearchIcon />
            </IconButton>
          }
        >
          <p>The content</p>
        </PanePage>
      ) : null}
    </Pane>
  );
}
const pageWith = (content: ReactElement): ReactElement => (
  <Pane label="Work" className="column-pane">
    <PanePage title="Agents" onBack={nothing}>
      {content}
    </PanePage>
  </Pane>
);
const pageBody = (): Element | null => document.querySelector('.nd-pane-body');

/** A control that goes away with its press */
function Once(): ReactElement {
  const [there, setThere] = useState(true);
  return there ? <Button onClick={() => setThere(false)}>Remove it</Button> : <p>It is gone</p>;
}

const todosWith = (above?: ReactNode): ReactElement => (
  <Pane label="Work" className="column-pane">
    <PanePage title="Todos" above={above} onBack={nothing}>
      Text
    </PanePage>
  </Pane>
);

describe('a page in a column', () => {
  test.each([false, true])('takes the focus, and gives it back to its opener (stays: %s)', async (stays) => {
    await render(<Column stays={stays} />);
    await userEvent.click(button('All agents'));
    await expect.element(button('Back')).toHaveFocus();
    await expect.element(page.getByRole('region', { name: 'Agents' })).toBeVisible();
    await expect.element(page.getByRole('heading', { name: 'Agents', level: 2 })).toBeVisible();
    await expectNoFaultsInAnyLook();
    await userEvent.keyboard('{Enter}');
    await expect.element(button('All agents')).toHaveFocus();
  });

  test('a focus outside of the page stays there', async () => {
    const screen = await render(
      <>
        <Button>Outside</Button>
        <PanePage title="Agents" onBack={nothing}>
          Text
        </PanePage>
      </>,
    );
    await userEvent.click(button('Outside'));
    await screen.rerender(<Button>Outside</Button>);
    await expect.element(button('Outside')).toHaveFocus();
  });

  test('its head is 44 px high and stays, while a list below it scrolls and draws only what is near', async () => {
    await render(
      <Pane label="Work" className="column-pane">
        <PanePage title="Agents" onBack={nothing}>
          <Rows
            label="Agents"
            rows={Array.from({ length: 500 }, (_, at) => ({ id: String(at), title: `Agent ${String(at)}` }))}
          />
        </PanePage>
      </Pane>,
    );
    expect(boxOf('.nd-pane-head').height).toBe(44);
    const { top } = boxOf('.nd-pane-head');
    expect(document.querySelectorAll('.nd-items-row').length).toBeLessThan(60);
    expect(boxOf('.nd-items').bottom).toBeLessThanOrEqual(boxOf('.nd-side-pane').bottom);
    document.querySelector('.nd-items')?.scrollTo(0, 2000);
    await expect.poll(() => document.querySelector('.nd-pane-head')?.hasAttribute('data-edge')).toBe(true);
    expect(boxOf('.nd-pane-head').top).toBe(top);
  });

  test('all parts in it have the same edges, and a long list leaves room for the next one', async () => {
    const screen = await render(list(30));
    const start = boxOf('.nd-pane-body').left;
    for (const part of [
      '.nd-items-row[data-opened]',
      '.nd-task-card',
      '.nd-changed-filter',
      '.nd-changed-row',
    ])
      expect(boxOf(part).left - start, part).toBeCloseTo(8, 0);
    expect(boxOf('.nd-count-number').left - start).toBeCloseTo(16, 0);
    expect(boxOf('.nd-items-name').left - start).toBeCloseTo(16, 0);
    expect(boxOf('.nd-items').height).toBe(160);
    const body = pageBody();
    expect(body?.scrollHeight).toBeGreaterThan(body?.clientHeight ?? 0);
    // A short list has the height of its rows.
    await screen.rerender(list(2));
    const items = document.querySelector('.nd-items');
    expect(items?.scrollHeight).toBe(items?.clientHeight);
  });

  test('a small line above the title makes the head 56 px high, and is no part of the name', async () => {
    const screen = await render(todosWith('A name that is much longer than the column that has it here'));
    expect(boxOf('.nd-pane-head').height).toBe(56);
    expect(boxOf('.nd-pane-above').bottom).toBeLessThanOrEqual(boxOf('.nd-pane-title').top);
    expect(boxOf('.nd-pane-above').height).toBeLessThan(20);
    expect(boxOf('.nd-pane-above').right).toBeLessThanOrEqual(boxOf('.nd-pane-head').right);
    await expect.element(page.getByRole('region', { name: 'Todos', exact: true })).toBeVisible();
    await expectNoFaultsInAnyLook();
    for (const none of [undefined, false, '']) {
      await screen.rerender(todosWith(none));
      expect(boxOf('.nd-pane-head').height).toBe(44);
    }
  });

  describe('Escape', () => {
    const outer = vi.fn<(event: KeyboardEvent) => void>();
    const onBack = vi.fn<() => void>();
    beforeEach(() => {
      outer.mockReset();
      onBack.mockReset();
    });
    /** A panel around the page also closes with Escape, if nobody took the key. */
    function Panel({ children }: { children: ReactElement }): ReactElement {
      useEffect(() => {
        const hear = (event: KeyboardEvent): void => {
          if (event.key === 'Escape' && !event.defaultPrevented) outer(event);
        };
        window.addEventListener('keydown', hear);
        return () => window.removeEventListener('keydown', hear);
      }, []);
      return (
        <>
          <p>Outside</p>
          <Pane label="Work" className="column-pane">
            <PanePage title="Agents" onBack={onBack}>
              {children}
            </PanePage>
          </Pane>
        </>
      );
    }
    test('goes back from a control, and only one time for the parts around it', async () => {
      await render(
        <Panel>
          <Button>Inside</Button>
        </Panel>,
      );
      button('Inside').element().focus();
      await userEvent.keyboard('{Escape}');
      expect(onBack).toHaveBeenCalledOnce();
      expect(outer).not.toHaveBeenCalled();
    });

    test('goes back when the control with the focus went away, but not after a press outside', async () => {
      await render(
        <Panel>
          <Once />
        </Panel>,
      );
      await userEvent.click(button('Remove it'));
      await expect.element(page.getByText('It is gone')).toBeVisible();
      expect(document.activeElement).toBe(document.body);
      await userEvent.keyboard('{Escape}');
      expect(onBack).toHaveBeenCalledOnce();
      expect(outer).not.toHaveBeenCalled();
      await userEvent.click(page.getByText('Outside'));
      await userEvent.keyboard('{Escape}');
      expect(onBack).toHaveBeenCalledOnce();
      expect(outer).toHaveBeenCalledOnce();
    });

    test('is first for a menu, a dialog and a field with a text', async () => {
      await render(
        <Panel>
          <>
            <Menu trigger={<Button>More</Button>}>
              <MenuItem>Rename</MenuItem>
            </Menu>
            <Dialog title="A window" trigger={<Button>Open it</Button>}>
              Text
            </Dialog>
            <TextInput aria-label="Name" />
          </>
        </Panel>,
      );
      await userEvent.click(button('More'));
      await expect.element(page.getByRole('menu')).toBeVisible();
      await userEvent.keyboard('{Escape}');
      await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
      await userEvent.click(button('Open it'));
      await expect.element(page.getByRole('dialog')).toBeVisible();
      await userEvent.keyboard('{Escape}');
      await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
      await userEvent.type(page.getByRole('textbox'), 'a');
      await userEvent.keyboard('{Escape}');
      expect(onBack).not.toHaveBeenCalled();
      await userEvent.clear(page.getByRole('textbox'));
      await userEvent.keyboard('{Escape}');
      expect(onBack).toHaveBeenCalledOnce();
    });
  });

  test('a long text without a control is a stop of the Tab key, so that the keys scroll it', async () => {
    const screen = await render(pageWith(<p>{'A long text. '.repeat(400)}</p>));
    await expect.poll(() => pageBody()?.getAttribute('tabindex')).toBe('0');
    await screen.rerender(pageWith(<p>Short</p>));
    await expect.poll(() => pageBody()?.hasAttribute('tabindex')).toBe(false);
  });
});

describe('counts that filter', () => {
  const options: CountOption<'work' | 'failed' | 'ended'>[] = [
    { value: 'work', label: 'running', count: 4, tone: 'work' },
    { value: 'failed', label: 'failed', count: 3, tone: 'danger' },
    { value: 'ended', label: 'ended', count: 1234 },
  ];

  test('one is on, and a second press shows all', async () => {
    const change = vi.fn();
    await render(<CountFilter label="Show only" options={options} onValueChange={change} />);
    await expect.element(page.getByRole('group', { name: 'Show only' })).toBeVisible();
    expect(boxOf('.nd-count-press').height).toBe(24);
    await userEvent.click(button('3 failed'));
    expect(change).toHaveBeenLastCalledWith('failed');
    await expect.element(button('3 failed')).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(button('1,234 ended'));
    expect(document.querySelectorAll('[aria-pressed="true"]')).toHaveLength(1);
    await expectNoFaultsInAnyLook();
    await userEvent.keyboard('{Enter}');
    expect(change).toHaveBeenLastCalledWith(null);
    expect(document.querySelectorAll('[aria-pressed="true"]')).toHaveLength(0);
  });

  test('the application can keep the value', async () => {
    const screen = await render(
      <CountFilter label="Show only" options={options} value="work" onValueChange={nothing} />,
    );
    await userEvent.click(button('3 failed'));
    await expect.element(button('4 running')).toHaveAttribute('aria-pressed', 'true');
    await screen.rerender(
      <CountFilter label="Show only" options={options} value={null} onValueChange={nothing} />,
    );
    await expect.element(button('4 running')).toHaveAttribute('aria-pressed', 'false');
  });
});

const choices = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((value) => ({
  value,
  label: `Choice ${value}`,
  disabled: value === 'f',
}));
const lefts = (): number[] => [
  ...new Set([...document.querySelectorAll('label')].map((one) => one.getBoundingClientRect().left)),
];
const focused = (): string | undefined =>
  document.activeElement instanceof HTMLInputElement ? document.activeElement.value : undefined;
const group = (narrow: boolean): ReactElement => (
  <div className="column-choices" data-narrow={narrow ? '' : undefined}>
    <RadioGroup columns aria-label="Choices" options={choices} />
  </div>
);

/** With one name that is longer than the others */
const long = (label: string): ReactElement => (
  <div className="column-choices">
    <RadioGroup columns aria-label="Choices" options={[{ value: 'long', label }, ...choices]} />
  </div>
);

describe('choices in columns', () => {
  test('cells are 168 px wide or more, and a narrow place has one column', async () => {
    const screen = await render(group(false));
    expect(lefts()).toHaveLength(3);
    expect(boxOf('label').width).toBeGreaterThanOrEqual(168);
    await screen.rerender(group(true));
    expect(lefts()).toHaveLength(1);
  });

  test.each(['ltr', 'rtl'])('the arrow keys go in two directions (%s)', async (dir) => {
    document.documentElement.dir = dir;
    const change = vi.fn();
    await render(
      <div className="column-choices">
        <RadioGroup columns aria-label="Choices" options={choices} defaultValue="a" onValueChange={change} />
      </div>,
    );
    const [next, back] = dir === 'rtl' ? ['{ArrowLeft}', '{ArrowRight}'] : ['{ArrowRight}', '{ArrowLeft}'];
    await userEvent.tab();
    await userEvent.keyboard(next);
    expect(focused()).toBe('b');
    expect(change).toHaveBeenLastCalledWith('b');
    await userEvent.keyboard('{ArrowDown}');
    expect(focused()).toBe('e');
    // One that is off is not there for the keys.
    await userEvent.keyboard(next);
    expect(focused()).toBe('g');
    // Around in the same column, and around all of them
    await userEvent.keyboard('{ArrowDown}');
    expect(focused()).toBe('a');
    await userEvent.keyboard('{ArrowUp}');
    expect(focused()).toBe('g');
    await userEvent.keyboard(next + next);
    expect(focused()).toBe('a');
    await userEvent.keyboard(back);
    expect(focused()).toBe('h');
    await userEvent.keyboard(`{ArrowUp}{ArrowUp}${next}`);
    expect(focused()).toBe('c');
    await expect.element(page.getByRole('radio', { name: 'Choice c' })).toBeChecked();
  });

  test('radio buttons in one row also go up and down', async () => {
    await render(
      <div className="column-choices">
        <RadioGroup columns aria-label="Choices" options={choices.slice(0, 3)} defaultValue="a" />
      </div>,
    );
    await userEvent.tab();
    await userEvent.keyboard('{ArrowDown}');
    expect(focused()).toBe('b');
    await userEvent.keyboard('{ArrowDown}{ArrowUp}{ArrowUp}');
    expect(focused()).toBe('a');
    await userEvent.keyboard('{ArrowUp}');
    expect(focused()).toBe('c');
    await userEvent.keyboard('{ArrowDown}');
    expect(focused()).toBe('a');
  });

  test('a long name makes the cells wider, so that it stays on one line', async () => {
    const screen = await render(long('Only this pull request'));
    const height = boxOf('label:nth-of-type(2)').height;
    expect(lefts()).toHaveLength(2);
    expect(boxOf('label').height).toBe(height);
    await screen.rerender(long('This and each pull request after it'));
    expect(lefts()).toHaveLength(1);
    expect(boxOf('label').height).toBe(height);
  });

  test.each([RadioGroup, CheckboxGroup])(
    'beside a long help, the detail has one line, and all choices of a row start at the same height',
    async (Choices) => {
      await render(
        <div className="column-choices">
          <Choices
            columns
            aria-label="Machines"
            options={[
              {
                value: 'a',
                label: 'Small',
                help: 'Two processors and enough memory for a short test',
                detail: '2 min',
              },
              { value: 'b', label: 'Large', detail: '40 min' },
              { value: 'c', label: 'Own' },
            ]}
          />
        </div>,
      );
      const inputs = [...document.querySelectorAll('input')].map((one) => one.getBoundingClientRect().top);
      expect(inputs[1]).toBeCloseTo(inputs[0] ?? 0, 0);
      expect(inputs[2]).toBeCloseTo(inputs[0] ?? 0, 0);
      const texts = [...document.querySelectorAll('.nd-choice-text')].map(
        (one) => one.getClientRects()[0]?.top,
      );
      expect(texts[1]).toBeCloseTo(texts[0] ?? 0, 0);
      const [first, second] = [...document.querySelectorAll('.nd-choice-detail')].map(
        (one) => one.getBoundingClientRect().height,
      );
      expect(first).toBe(second);
      expect(boxOf('.nd-choice-help').height).toBeGreaterThan(30);
      await expectNoFaultsInAnyLook();
    },
  );

  test('for checkboxes, the arrow keys move only the focus', async () => {
    const change = vi.fn();
    await render(
      <div className="column-choices">
        <CheckboxGroup columns label="Choices" options={choices} onValueChange={change} />
      </div>,
    );
    await userEvent.tab();
    await userEvent.keyboard('{ArrowDown}{ArrowRight}');
    expect(focused()).toBe('e');
    expect(change).not.toHaveBeenCalled();
    await userEvent.keyboard(' ');
    expect(change).toHaveBeenLastCalledWith(['e']);
    await expectNoFaultsInAnyLook();
  });
});

const parts = (selector: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(selector)];

test('in a page of a column, the words at the end of a title get a second line, and a button stands beside a detail', async () => {
  await page.viewport(312, 600);
  await render(
    <>
      <Group
        size="pane"
        title="Budget"
        detail="No limit"
        aside={<Button size="small">Set a budget</Button>}
      />
      <Group size="pane" title="This run" aside="1.8 credits, 2 requests">
        <p>Its numbers</p>
      </Group>
      <Group size="pane" title="This run" aside="1.8 credits, 2 requests, 14 messages and 3 files" />
    </>,
  );
  const heads = parts('.nd-group-head');
  expect(parts('.nd-group').map((one) => one.offsetHeight)).toEqual([45, 77, 45]);
  // All titles start at one place, and all ends stop at one.
  const titles = parts('.nd-group-part').map((one) => one.getBoundingClientRect());
  expect(titles.map(({ left, height }) => [left, height])).toEqual([
    [18, 20],
    [18, 20],
    [18, 20],
  ]);
  const [set, ends] = [parts('.nd-group-detail')[0], parts('.nd-group-aside')];
  expect(set?.getBoundingClientRect().top).toBeLessThan(titles[0]?.bottom ?? 0);
  expect(ends.map((one) => Math.round(one.getBoundingClientRect().right))).toEqual([294, 294, 294]);
  expect(ends.map((one) => one.offsetHeight)).toEqual([28, 18, 36]);
  expect(heads.every((one) => one.scrollWidth <= one.clientWidth)).toBe(true);
  await expectNoFaults();
});
