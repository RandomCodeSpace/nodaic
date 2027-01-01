import { useState, type ReactElement, type ReactNode } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  ChoiceList,
  CloseIcon,
  DocumentTabs,
  Row,
  RowArea,
  RowGroup,
  RowList,
  Segmented,
  Tabs,
  Tree,
  type RowRename,
} from '../src/index.ts';
import { expectNoFaults } from './setup.ts';

const nothing = (): void => undefined;
/** React 18 does not know `inert`. */
const inert =
  (off: boolean) =>
  (element: HTMLElement | null): void =>
    void element?.toggleAttribute('inert', off);
const row = (name: string) => page.getByRole('button', { name, exact: true });
const stops = (): (string | null)[] =>
  [...document.querySelectorAll<HTMLElement>('.nd-row-main')]
    .filter(({ tabIndex }) => tabIndex === 0)
    .map(({ textContent }) => textContent.trim());

function Files({ names, chosen }: { names: readonly string[]; chosen?: string }): ReactElement {
  return (
    <RowList label="Files">
      {names.map((name) => (
        <Row key={name} onClick={nothing} chosen={name === chosen}>
          {name}
        </Row>
      ))}
    </RowList>
  );
}

const options = [
  { value: 'a', label: 'a' },
  { value: 'b', label: 'b' },
];

function Hidden({ off }: { off: boolean }): ReactElement {
  return (
    <div hidden={off}>
      <RowList label="Files">
        <li ref={inert(true)}>
          <Row onClick={nothing}>a</Row>
        </li>
        <Row onClick={nothing}>b</Row>
      </RowList>
    </div>
  );
}

describe('a list in a part that is off', () => {
  const lists: Record<string, ReactNode> = {
    RowList: <Files names={['a', 'b']} chosen="b" />,
    RowArea: (
      <RowArea>
        <Files names={['a', 'b']} chosen="b" />
      </RowArea>
    ),
    RowGroup: (
      <RowList label="All">
        <RowGroup title="Group" fixed>
          <Row onClick={nothing}>a</Row>
          <Row onClick={nothing} chosen>
            b
          </Row>
        </RowGroup>
      </RowList>
    ),
  };

  test.each(Object.entries(lists))('%s has its tab stop when the part opens', async (_, list) => {
    const part = (off: boolean): ReactElement => <div ref={inert(off)}>{list}</div>;
    const { rerender } = await render(part(true));
    await rerender(part(false));
    expect(stops()).toEqual(['b']);
    await userEvent.tab();
    await expect.element(row('b')).toHaveFocus();
  });

  // These keep their tab stop in the data, or on the list itself.
  const others: Record<string, ReactElement> = {
    Tree: <Tree label="Files" options={options} />,
    Tabs: <Tabs label="Parts" options={options.map((one) => ({ ...one, content: one.label }))} />,
    DocumentTabs: (
      <DocumentTabs
        id="open"
        label="Open"
        options={options}
        value="b"
        onValueChange={nothing}
        onClose={nothing}
      />
    ),
    Segmented: <Segmented aria-label="View" options={options} />,
    ChoiceList: <ChoiceList label="Names" options={options} onTake={nothing} />,
  };
  test.each(Object.entries(others))('%s has its tab stop too', async (_, list) => {
    const part = (off: boolean): ReactElement => <main ref={inert(off)}>{list}</main>;
    const { rerender } = await render(part(true));
    await rerender(part(false));
    await userEvent.tab();
    expect(document.activeElement?.closest('main')).not.toBeNull();
  });

  test('a hidden part is the same, and a row that is off in the list is still no stop', async () => {
    const { rerender } = await render(<Hidden off />);
    await rerender(<Hidden off={false} />);
    expect(stops()).toEqual(['b']);
  });
});

describe('the first tab stop', () => {
  test('is the chosen row, also if it comes later or changes', async () => {
    const { rerender } = await render(<Files names={['a', 'b', 'c']} />);
    expect(stops()).toEqual(['a']);
    await rerender(<Files names={['a', 'b', 'c']} chosen="b" />);
    await expect.poll(stops).toEqual(['b']);
    await rerender(<Files names={['a', 'b', 'c']} chosen="c" />);
    await expect.poll(stops).toEqual(['c']);
    await rerender(<Files names={['a', 'b', 'c', 'd']} chosen="d" />);
    await expect.poll(stops).toEqual(['d']);
  });

  test('stays the row that had the focus', async () => {
    const { rerender } = await render(<Files names={['a', 'b', 'c']} chosen="b" />);
    await userEvent.tab();
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(row('a')).toHaveFocus();
    await rerender(<Files names={['a', 'b', 'c']} chosen="c" />);
    await expect.element(row('c')).toHaveAttribute('aria-current');
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(stops()).toEqual(['a']);
    await expect.element(row('a')).toHaveFocus();
  });
});

test('Right goes to the actions and then to `more`, in the order of the page', async () => {
  await render(
    <RowList label="Runs">
      <Row
        onClick={nothing}
        detail="Ada, Grace"
        more={{ text: '+3', label: '+3 people' }}
        actions={[{ label: 'Remove', icon: <CloseIcon />, onClick: nothing }]}
      >
        Review
      </Row>
    </RowList>,
  );
  const names = [...document.querySelectorAll('.nd-row button')].map((button) =>
    button.getAttribute('aria-label'),
  );
  expect(names.slice(1)).toEqual(['Remove', '+3 people']);
  await userEvent.tab();
  await userEvent.keyboard('{ArrowRight}');
  await expect.element(row('Remove')).toHaveFocus();
  await userEvent.keyboard('{ArrowRight}');
  await expect.element(row('+3 people')).toHaveFocus();
  // With the mouse over the row, the room below the actions does not cover it.
  await userEvent.hover(row('Review Ada, Grace'));
  const { left, right, top, bottom } = row('+3 people').element().getBoundingClientRect();
  const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
  expect(hit?.closest('button')).toBe(row('+3 people').element());
  await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
  expect(document.activeElement?.className).toContain('nd-row-main');
});

const field = page.getByRole('textbox', { name: 'Name' });

const goals = (): Promise<string | null> => Promise.resolve('goals.md');
const on = { disabled: false, reason: undefined };

function File({
  done,
  run = goals,
  value = 'plan.md',
  off = on,
  act = nothing,
}: {
  done: (value: string | null) => void;
  run?: NonNullable<RowRename['suggest']>['run'];
  value?: string;
  off?: { disabled: boolean; reason: string | undefined };
  act?: () => void;
}): ReactElement {
  const [open, setOpen] = useState(true);
  const rename: RowRename = {
    label: 'Name',
    value,
    open,
    onOpen: () => setOpen(true),
    onDone: (name) => {
      done(name);
      setOpen(false);
    },
    suggest: { label: 'Find a name', icon: <CloseIcon />, run, ...off },
  };
  return (
    <RowList label="Files">
      <Row onClick={nothing} rename={rename} actions={[{ label: 'Copy', icon: <CloseIcon />, onClick: act }]}>
        {value}
      </Row>
    </RowList>
  );
}

/** Safari on a phone takes the focus out of the field and gives it to nothing. */
const tap = (target: Element, end: 'click' | 'cancel' | 'nothing' = 'click'): void => {
  const own = { bubbles: true, cancelable: true, pointerType: 'touch' };
  target.dispatchEvent(new PointerEvent('pointerdown', own));
  target.dispatchEvent(new PointerEvent(end === 'cancel' ? 'pointercancel' : 'pointerup', own));
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  if (end === 'click') target.dispatchEvent(new MouseEvent('click', own));
};

describe('the field for a name', () => {
  test.each([
    ['', '{Enter}', ''],
    ['   ', '{Enter}', ''],
    ['', '{Escape}', null],
    ['plan.md', '{Enter}', null],
    [' new.md ', '{Enter}', 'new.md'],
  ])('with the text "%s" and %s, it gives %j', async (text, key, result) => {
    const done = vi.fn<(value: string | null) => void>();
    await render(<File done={done} />);
    await userEvent.fill(field, text);
    await userEvent.keyboard(key);
    expect(done).toHaveBeenCalledExactlyOnceWith(result);
  });

  test('a name that comes from the application while the field is open stays', async () => {
    const done = vi.fn<(value: string | null) => void>();
    const screen = await render(<File done={done} />);
    await screen.rerender(<File done={done} value="goals.md" />);
    await expect.element(field).toHaveValue('plan.md');
    await userEvent.keyboard('{Enter}');
    expect(done).toHaveBeenCalledExactlyOnceWith(null);
  });

  test.each([
    ['nothing', () => undefined],
    ['a promise of nothing', () => Promise.resolve()],
  ])('a suggestion that gives %s closes the field without a change', async (_, run) => {
    const done = vi.fn<(value: string | null) => void>();
    await render(<File done={done} run={run} />);
    await userEvent.fill(field, 'new.md');
    await page.getByRole('button', { name: 'Find a name' }).click();
    await expect.element(field).not.toBeInTheDocument();
    expect(done).toHaveBeenCalledExactlyOnceWith(null);
  });

  test('without a name before, an empty text is no change', async () => {
    const done = vi.fn<(value: string | null) => void>();
    await render(<File done={done} value="" />);
    await userEvent.keyboard('{Enter}');
    expect(done).toHaveBeenCalledExactlyOnceWith(null);
  });

  test('a tap on the suggestion that takes the focus away keeps the field', async () => {
    const done = vi.fn<(value: string | null) => void>();
    await render(<File done={done} />);
    await userEvent.fill(field, 'draft');
    tap(row('Find a name').element());
    await expect.element(field).toHaveValue('goals.md');
    expect(done).not.toHaveBeenCalled();
    await expect.element(field).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(done).toHaveBeenCalledExactlyOnceWith('goals.md');
  });

  test.each(['cancel', 'nothing'] as const)('a tap that ends with %s ends the edit', async (end) => {
    const done = vi.fn<(value: string | null) => void>();
    await render(<File done={done} />);
    await userEvent.fill(field, 'draft');
    tap(row('Find a name').element(), end);
    await expect.poll(() => done.mock.calls).toEqual([['draft']]);
  });

  test('a tap outside ends the edit at once, and one on an action of the row before the action runs', async () => {
    const calls: string[] = [];
    const done = (value: string | null): void => void calls.push(String(value));
    const { unmount } = await render(<File done={done} />);
    await userEvent.fill(field, 'draft');
    tap(document.body);
    expect(calls).toEqual(['draft']);
    await unmount();
    await render(<File done={done} act={() => calls.push('act')} />);
    await userEvent.fill(field, 'second');
    tap(row('Copy').element());
    expect(calls).toEqual(['draft', 'second', 'act']);
  });

  test('Escape saves nothing, also for a name with a space at its end', async () => {
    const done = vi.fn<(value: string | null) => void>();
    const { unmount } = await render(<File done={done} value="plan " />);
    await userEvent.keyboard('{Escape}');
    expect(done).toHaveBeenLastCalledWith(null);
    await unmount();
    await render(<File done={done} value="plan " />);
    await userEvent.keyboard('{Enter}');
    expect(done).toHaveBeenLastCalledWith(null);
  });

  test('a suggestion that is off now says why, and the field stays', async () => {
    const done = vi.fn<(value: string | null) => void>();
    const run = vi.fn<() => Promise<string | null>>();
    await render(<File done={done} run={run} off={{ disabled: true, reason: 'A name is on its way' }} />);
    const button = row('Find a name');
    await expect.element(button).toHaveAttribute('aria-disabled', 'true');
    await userEvent.tab();
    await expect.element(button).toHaveFocus();
    await expect.element(page.getByRole('tooltip')).toHaveTextContent('A name is on its way');
    await userEvent.keyboard('{Enter}');
    await button.click({ force: true });
    expect(run).not.toHaveBeenCalled();
    expect(done).not.toHaveBeenCalled();
    await expectNoFaults();
  });
});
