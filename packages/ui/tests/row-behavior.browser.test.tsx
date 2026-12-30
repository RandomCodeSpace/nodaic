import { type ReactElement, type ReactNode } from 'react';
import { describe, expect, test } from 'vitest';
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
} from '../src/index.ts';

const nothing = (): void => undefined;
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
        <li inert>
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
    const part = (off: boolean): ReactElement => <div inert={off}>{list}</div>;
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
    const part = (off: boolean): ReactElement => <main inert={off}>{list}</main>;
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
