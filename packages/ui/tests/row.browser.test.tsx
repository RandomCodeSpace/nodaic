import { useState, type ReactElement } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { CloseIcon, Row, RowGroup, RowList, Tooltip, type RowProps } from '../src/index.ts';
import { expectNoFaults } from './setup.ts';

const nothing = (): void => undefined;
const row = (name: string) => page.getByRole('button', { name, exact: true });
const box = (element: Element): number[] => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return [left, top, width, height].map((value) => Math.round(value * 10) / 10);
};

function Files({ names, ...rest }: { names: readonly string[] } & Partial<RowProps>): ReactElement {
  return (
    <RowList label="Files">
      {names.map((name) => (
        <Row key={name} onClick={nothing} {...(rest as object)}>
          {name}
        </Row>
      ))}
    </RowList>
  );
}

describe('RowList', () => {
  test('is one tab stop, and the arrow keys, Home and End move the focus', async () => {
    await render(
      <>
        <Files names={['a', 'b', 'c']} />
        <button type="button">After</button>
      </>,
    );
    await userEvent.tab();
    await expect.element(row('a')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await expect.element(row('c')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(row('c')).toHaveFocus();
    await userEvent.keyboard('{Home}');
    await expect.element(row('a')).toHaveFocus();
    await userEvent.keyboard('{End}{ArrowUp}');
    await expect.element(row('b')).toHaveFocus();
    await userEvent.tab();
    await expect.element(row('After')).toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect.element(row('b')).toHaveFocus();
  });

  test('the first tab stop is the chosen row', async () => {
    await render(
      <RowList label="Files">
        <Row onClick={nothing}>a</Row>
        <Row onClick={nothing} chosen>
          b
        </Row>
      </RowList>,
    );
    await userEvent.tab();
    await expect.element(row('b')).toHaveFocus();
    await expect.element(row('b')).toHaveAttribute('aria-current', 'true');
  });

  test('the focus stays in the list if its row goes away', async () => {
    const screen = await render(<Files names={['a', 'b', 'c']} />);
    await userEvent.tab();
    await userEvent.keyboard('{ArrowDown}');
    await screen.rerender(<Files names={['a', 'c']} />);
    await expect.element(row('c')).toHaveFocus();
    await screen.rerender(<Files names={['a']} />);
    await expect.element(row('a')).toHaveFocus();
  });

  test('does not take the focus if it was in a different place', async () => {
    const screen = await render(<Files names={['a', 'b']} />);
    await row('b').click();
    const active = document.activeElement;
    if (active instanceof HTMLElement) active.blur();
    await screen.rerender(<Files names={['a']} />);
    await new Promise((done) => setTimeout(done, 50));
    expect(document.activeElement).toBe(document.body);
  });

  test('a fold keeps one tab stop and leaves out its rows', async () => {
    await render(
      <RowList label="Files">
        <RowGroup title="Today">
          <Row onClick={nothing}>a</Row>
        </RowGroup>
        <RowGroup title="Older">
          <Row onClick={nothing}>b</Row>
        </RowGroup>
      </RowList>,
    );
    await userEvent.tab();
    await expect.element(row('Today')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect.element(row('Today')).toHaveAttribute('aria-expanded', 'false');
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(row('Older')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(row('b')).toHaveFocus();
  });
});

function Folder({ onOpen }: { onOpen: () => void }): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <RowList label="Files">
      <Row expanded={open} onExpandedChange={setOpen} onClick={onOpen}>
        src
      </Row>
      {open ? (
        <Row level={1} onClick={nothing}>
          main.go
        </Row>
      ) : null}
      <Row onClick={nothing}>README</Row>
    </RowList>
  );
}

test.each(['ltr', 'rtl'])('the arrow keys open, close and go up in a tree, %s', async (direction) => {
  document.documentElement.dir = direction;
  const [forward, backward] =
    direction === 'rtl' ? ['{ArrowLeft}', '{ArrowRight}'] : ['{ArrowRight}', '{ArrowLeft}'];
  const press = vi.fn<() => void>();
  await render(<Folder onOpen={press} />);
  await userEvent.tab();
  await userEvent.keyboard(forward);
  await expect.element(row('src')).toHaveAttribute('aria-expanded', 'true');
  await expect.element(row('src')).toHaveFocus();
  await userEvent.keyboard('{ArrowDown}');
  await expect.element(row('main.go')).toHaveFocus();
  await userEvent.keyboard(backward);
  await expect.element(row('src')).toHaveFocus();
  await userEvent.keyboard(backward);
  await expect.element(row('src')).toHaveAttribute('aria-expanded', 'false');
  expect(press).not.toHaveBeenCalled();
  document.documentElement.removeAttribute('dir');
});

describe('the actions of a row', () => {
  const actions = [
    { label: 'Rename', icon: <CloseIcon />, onClick: vi.fn<() => void>() },
    { label: 'Remove', icon: <CloseIcon />, onClick: vi.fn<() => void>() },
  ] as const;

  test('are not in the tab order, and the arrow keys go to them and back', async () => {
    const press = vi.fn<() => void>();
    await render(
      <RowList label="Files">
        <Row onClick={press} actions={actions} end="2 MB">
          a
        </Row>
      </RowList>,
    );
    const main = page.getByRole('button', { name: 'a 2 MB' });
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(row('Rename')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}{Enter}');
    expect(actions[1].onClick).toHaveBeenCalledOnce();
    expect(press).not.toHaveBeenCalled();
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    await expect.element(main).toHaveFocus();
    await expectNoFaults();
  });

  test('take the place of the fact at the end, and nothing moves', async () => {
    const screen = await render(
      <div className="test-room">
        <RowList label="Files">
          <Row onClick={nothing} actions={actions} end="2 MB">
            A long name of a file that does not have enough room in this line, so that it ends with points
          </Row>
        </RowList>
      </div>,
    );
    const find = (name: string): Element => {
      const element = screen.container.querySelector(name);
      if (!element) throw new Error(name);
      return element;
    };
    const before = [box(find('.nd-row')), box(find('.nd-row-title')), box(find('.nd-row-end'))];
    await userEvent.hover(find('.nd-row-main'));
    await expect.poll(() => getComputedStyle(find('.nd-row-actions')).opacity).toBe('1');
    expect(getComputedStyle(find('.nd-row-end')).opacity).toBe('0');
    expect([box(find('.nd-row')), box(find('.nd-row-title')), box(find('.nd-row-end'))]).toEqual(before);
    const [tools, end] = [
      find('.nd-row-actions').getBoundingClientRect(),
      find('.nd-row-end').getBoundingClientRect(),
    ];
    expect(tools.left).toBeGreaterThanOrEqual(end.left - 1);
  });
});

describe('Row', () => {
  test.each([
    ['tiny', 24, 38],
    ['small', 28, 44],
    ['medium', 32, 52],
    ['large', 36, 60],
  ] as const)('%s is %i px high, and %i px with a second line', async (size, one, two) => {
    const screen = await render(
      <>
        <Row size={size} onClick={nothing}>
          One
        </Row>
        <Row size={size} onClick={nothing} detail="More">
          Two
        </Row>
      </>,
    );
    const heights = [...screen.container.querySelectorAll('.nd-row')].map((line) => box(line)[3]);
    expect(heights).toEqual([one, two]);
  });

  test('a button, a link and a plain line have the same measures', async () => {
    const screen = await render(
      <>
        <Row onClick={nothing}>Name</Row>
        <Row href="/a">Name</Row>
        <Row>Name</Row>
        <Row onClick={nothing} chosen>
          Name
        </Row>
      </>,
    );
    const titles = [...screen.container.querySelectorAll('.nd-row-title')].map((title) =>
      title.getBoundingClientRect(),
    );
    const lines = [...screen.container.querySelectorAll('.nd-row')].map((line) =>
      line.getBoundingClientRect(),
    );
    expect(new Set(lines.map(({ height }) => height)).size).toBe(1);
    expect(new Set(titles.map(({ left }) => left)).size).toBe(1);
    expect(new Set(titles.map(({ top }, at) => Math.round(top - (lines[at]?.top ?? 0)))).size).toBe(1);
  });

  test('F2 changes the name in its place, and the focus comes back', async () => {
    const done = vi.fn<(value: string | null) => void>();
    function File(): ReactElement {
      const [open, setOpen] = useState(false);
      const [name, setName] = useState('plan.md');
      return (
        <RowList label="Files">
          <Row
            onClick={nothing}
            detail="Today"
            rename={{
              label: 'Name of the file',
              value: name,
              open,
              onOpen: () => setOpen(true),
              onDone: (value) => {
                done(value);
                setOpen(false);
                if (value !== null) setName(value);
              },
            }}
          >
            {name}
          </Row>
        </RowList>
      );
    }
    const screen = await render(<File />);
    const line = (): number[] => box(screen.container.querySelector('.nd-row') ?? document.body);
    const before = line();
    await userEvent.tab();
    await userEvent.keyboard('{F2}');
    const field = page.getByRole('textbox', { name: 'Name of the file' });
    await expect.element(field).toHaveFocus();
    expect(line()).toEqual(before);
    await userEvent.keyboard('{Escape}');
    expect(done).toHaveBeenLastCalledWith(null);
    await expect.element(page.getByRole('button')).toHaveFocus();
    await userEvent.keyboard('{F2}');
    await userEvent.fill(field, 'goals.md');
    await userEvent.keyboard('{Enter}');
    expect(done).toHaveBeenLastCalledWith('goals.md');
    expect(done).toHaveBeenCalledTimes(2);
    await expect.element(page.getByRole('button', { name: 'goals.md Today' })).toHaveFocus();
  });

  test('a row that is off can say why with a tooltip', async () => {
    const press = vi.fn<() => void>();
    await render(
      <Tooltip text="Only an owner can open it">
        <Row disabled onClick={press}>
          plan.md
        </Row>
      </Tooltip>,
    );
    await userEvent.tab();
    await expect.element(row('plan.md')).toHaveFocus();
    await expect.element(page.getByRole('tooltip')).toHaveTextContent('Only an owner can open it');
    await userEvent.keyboard('{Enter}');
    expect(press).not.toHaveBeenCalled();
  });
});
