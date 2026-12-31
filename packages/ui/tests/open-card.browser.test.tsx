import { useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Button, Row, RowList, Rows, TaskList, type RowItem, type TaskItem } from '../src/index.ts';
import './open-card.css';
import { expectNoFaultsInAnyLook, setLook } from './setup.ts';

const nothing = (): void => undefined;
const names = (count: number): string[] => Array.from({ length: count }, (_, at) => `Item ${String(at)}`);
const rows = (count: number): RowItem[] =>
  names(count).map((title) => ({ id: title, title, detail: 'quiet words' }));
const tasks = (count: number): TaskItem[] =>
  names(count).map((title) => ({ id: title, title, state: 'open' }));
/** The press of an item. A button in its card has its name too. */
const press = (name: string) =>
  page.getByRole('button', { name: new RegExp(`^(?:Not started )?${name}\\b`) });
const card = (): HTMLElement | null => document.querySelector('.nd-open-card');
const content = (id: string): ReactElement => (
  <>
    <p>About {id}</p>
    <Button size="small">Stop {id}</Button>
  </>
);
const settled = (): Promise<void> =>
  new Promise((done) => void requestAnimationFrame(() => requestAnimationFrame(() => done())));

/** A plain `Row` for each item. The application says which one is open. */
function PlainRows({ count }: { count: number }): ReactElement {
  const [open, setOpen] = useState<string>();
  return (
    <div className="open-card-box open-card-scroll">
      <RowList label="Items">
        {names(count).map((name) => (
          <Row
            key={name}
            foldPlace="none"
            expanded={open === name}
            onExpandedChange={(on) => setOpen(on ? name : undefined)}
            contentOf={() => content(name)}
          >
            {name}
          </Row>
        ))}
      </RowList>
    </div>
  );
}

const lists: Record<string, (count: number) => ReactElement> = {
  Rows: (count) => (
    <div className="open-card-box">
      <Rows label="Items" rows={rows(count)} contentOf={content} />
    </div>
  ),
  TaskList: (count) => (
    <div className="open-card-box open-card-scroll">
      <TaskList label="Items" tasks={tasks(count)} contentOf={content} />
    </div>
  ),
  Row: (count) => <PlainRows count={count} />,
};

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(500, 700);
});
afterEach(() => {
  document.documentElement.removeAttribute('dir');
});

describe.each(Object.entries(lists))('%s', (_, list) => {
  test('a press opens one item in its place, and Escape gives the focus back to its row', async () => {
    await render(list(6));
    const before = [...document.querySelectorAll('li')].map((item) => item.textContent.trim());
    await expect.element(press('Item 2')).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(press('Item 2'));
    await expect.element(press('Item 2')).toHaveAttribute('aria-expanded', 'true');
    expect(card()?.textContent).toBe('About Item 2Stop Item 2');
    expect(card()?.closest('li')?.textContent).toContain('Item 2');
    // The other rows keep their order.
    expect(
      [...document.querySelectorAll('li')].map((item) =>
        item.textContent.replace('About Item 2Stop Item 2', '').trim(),
      ),
    ).toEqual(before);
    await expectNoFaultsInAnyLook();
    await userEvent.click(page.getByRole('button', { name: 'Stop Item 2' }));
    await userEvent.keyboard('{Escape}');
    expect(card()).toBeNull();
    await expect.element(press('Item 2')).toHaveFocus();
  });

  test('one item is open at a time, and Escape on its row closes it too', async () => {
    await render(list(6));
    await userEvent.click(press('Item 1'));
    await userEvent.click(press('Item 3'));
    expect(document.querySelectorAll('.nd-open-card')).toHaveLength(1);
    expect(card()?.textContent).toContain('About Item 3');
    await expect.element(press('Item 3')).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(card()).toBeNull();
    await expect.element(press('Item 3')).toHaveFocus();
  });

  test.each(['ltr', 'rtl'])('the arrow keys open and close it (%s)', async (dir) => {
    document.documentElement.dir = dir;
    await render(list(6));
    const [on, off] = dir === 'rtl' ? ['{ArrowLeft}', '{ArrowRight}'] : ['{ArrowRight}', '{ArrowLeft}'];
    await userEvent.tab();
    await userEvent.keyboard(`{ArrowDown}${on}`);
    expect(card()?.textContent).toContain('About Item 1');
    await userEvent.keyboard(off);
    expect(card()).toBeNull();
    await expect.element(press('Item 1')).toHaveFocus();
  });

  test('Escape in a card is only for this card', async () => {
    const outside = vi.fn((event: KeyboardEvent) => event.defaultPrevented);
    window.addEventListener('keydown', outside);
    await render(list(6));
    await userEvent.click(press('Item 2'));
    // A press on the words gives the focus to the card.
    await userEvent.click(page.getByText('About Item 2'));
    await userEvent.keyboard('{Escape}');
    expect(card()).toBeNull();
    expect(outside).toHaveLastReturnedWith(true);
    window.removeEventListener('keydown', outside);
  });

  test('what opens comes into view by the smallest scroll of its list', async () => {
    await render(
      <div className="open-card-scroll" data-testid="around">
        {list(30)}
        <p className="open-card-more">Page</p>
      </div>,
    );
    const item = press('Item 7').element();
    let box = item.closest('li')?.parentElement ?? null;
    while (box && !/auto/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
    if (!box) throw new Error('No box');
    // The row is at the lower edge.
    box.scrollTop +=
      item.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom + (box.scrollTop ? 0 : 2);
    await settled();
    // The driver of Firefox scrolls to the middle before a click.
    if (item instanceof HTMLElement) item.focus({ preventScroll: true });
    await userEvent.keyboard('{Enter}');
    await settled();
    const own = card()?.getBoundingClientRect();
    const view = box.getBoundingClientRect();
    expect(own?.bottom).toBeLessThanOrEqual(view.bottom);
    expect(own?.bottom).toBeGreaterThan(view.bottom - 12);
    expect(document.scrollingElement?.scrollTop).toBe(0);
    // All of it is in view, so nothing moves.
    const { scrollTop } = box;
    await userEvent.click(page.getByText('About Item 7'));
    expect(box.scrollTop).toBe(scrollTop);
  });
});

test('a closed row has no element and no content for this', async () => {
  const contentOf = vi.fn(content);
  const counts: number[] = [];
  for (const element of [
    <Rows key="a" label="Items" rows={rows(20)} onOpen={nothing} fits />,
    <Rows key="b" label="Items" rows={rows(20)} contentOf={contentOf} fits />,
    <TaskList key="c" label="Items" tasks={tasks(20)} onOpen={nothing} />,
    <TaskList key="d" label="Items" tasks={tasks(20)} contentOf={contentOf} />,
  ]) {
    const screen = await render(element);
    counts.push(screen.container.querySelectorAll('ul *').length);
    await screen.unmount();
  }
  expect(counts[1]).toBe(counts[0]);
  expect(counts[3]).toBe(counts[2]);
  expect(contentOf).not.toHaveBeenCalled();
});

test('with `multiple`, each row opens and closes on its own', async () => {
  const change = vi.fn();
  await render(
    <Rows
      label="Items"
      rows={rows(5)}
      fits
      multiple
      defaultOpened={['Item 1']}
      onOpenedChange={change}
      contentOf={content}
    />,
  );
  await userEvent.click(press('Item 3'));
  expect(change).toHaveBeenLastCalledWith(['Item 1', 'Item 3']);
  expect(document.querySelectorAll('.nd-open-card')).toHaveLength(2);
  await userEvent.click(press('Item 1').first());
  expect(change).toHaveBeenLastCalledWith(['Item 3']);
  expect(document.querySelectorAll('.nd-open-card')).toHaveLength(1);
});

function Linked(): ReactElement {
  const [opened, setOpened] = useState<string | null>(null);
  const link = (id: string): ReactElement => (
    <Button onClick={() => setOpened('Item 300')}>{id === 'Item 300' ? 'Here' : 'Go'}</Button>
  );
  return (
    <div className="open-card-box">
      <Rows label="Items" rows={rows(400)} opened={opened} onOpenedChange={setOpened} contentOf={link} />
    </div>
  );
}

test('a link in a card opens a different item, also one that is not drawn', async () => {
  await render(<Linked />);
  await userEvent.click(press('Item 2'));
  await userEvent.click(page.getByRole('button', { name: 'Go' }));
  await expect.element(page.getByRole('button', { name: 'Here' })).toBeVisible();
  await expect.element(press('Item 300')).toHaveFocus();
  await settled();
  const box = document.querySelector('.nd-items')?.getBoundingClientRect();
  const own = card()?.getBoundingClientRect();
  expect(own?.bottom).toBeLessThanOrEqual(box?.bottom ?? 0);
  expect(own?.top).toBeGreaterThan(box?.top ?? Infinity);
});

test('a card can have a list of its own, with its own keys', async () => {
  const inner = vi.fn();
  await render(
    <RowList label="Outer">
      {['One', 'Two'].map((name) => (
        <Row
          key={name}
          chosen={name === 'One'}
          expanded={name === 'One'}
          onExpandedChange={nothing}
          contentOf={() => (
            <RowList label="Inner">
              <Row onClick={inner}>Inner 1</Row>
              <Row onClick={inner}>Inner 2</Row>
            </RowList>
          )}
        >
          {name}
        </Row>
      ))}
    </RowList>,
  );
  await userEvent.tab();
  await expect.element(press('One')).toHaveFocus();
  await userEvent.keyboard('{ArrowDown}');
  await expect.element(press('Two')).toHaveFocus();
  await userEvent.tab({ shift: true });
  await userEvent.keyboard('{ArrowDown}');
  await expect.element(press('Inner 2')).toHaveFocus();
  // Each list has one tab stop.
  expect(document.querySelectorAll('.nd-row-main[tabindex="0"]')).toHaveLength(2);
  await expectNoFaultsInAnyLook();
});

test('a list in a card of `Rows` keeps its presses', async () => {
  const inner = vi.fn();
  await render(
    <Rows
      label="Outer"
      rows={rows(3)}
      fits
      defaultOpened="Item 1"
      contentOf={() => (
        <Rows label="Inner" fits rows={[{ id: 'Item 2', title: 'Inner' }]} contentOf={() => inner()} />
      )}
    />,
  );
  await userEvent.click(page.getByRole('button', { name: 'Inner' }));
  expect(inner).toHaveBeenCalled();
  await expect.element(press('Item 2')).toHaveAttribute('aria-expanded', 'false');
  // The first Escape is for the inner one.
  await userEvent.keyboard('{Escape}');
  await expect.element(page.getByRole('button', { name: 'Inner' })).toHaveAttribute('aria-expanded', 'false');
  await expect.element(press('Item 1')).toHaveAttribute('aria-expanded', 'true');
  await userEvent.keyboard('{Escape}');
  await expect.element(press('Item 1')).toHaveFocus();
});

test('a change of the content draws only the open row', async () => {
  let drawn = 0;
  const list = (words: string): ReactElement => (
    <Rows
      label="Items"
      rows={rows(30)}
      fits
      defaultOpened="Item 1"
      contentOf={() => {
        drawn += 1;
        return <p>{words}</p>;
      }}
    />
  );
  const screen = await render(list('First'));
  const rowsBefore = [...document.querySelectorAll('.nd-items-row')];
  const changed = new Set<Element | null | undefined>();
  const observer = new MutationObserver((all) => {
    for (const { target } of all) changed.add(target.parentElement?.closest('li'));
  });
  observer.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
  drawn = 0;
  await screen.rerender(list('Second'));
  await settled();
  expect(drawn).toBeLessThanOrEqual(2);
  expect([...changed]).toEqual([rowsBefore[1]]);
  observer.disconnect();
});

test('a list keeps what is open for the next visit', async () => {
  const list = <Rows label="Items" rows={rows(5)} fits memory="open-card" contentOf={content} />;
  const screen = await render(list);
  await userEvent.click(press('Item 2'));
  await screen.unmount();
  await render(list);
  expect(card()?.textContent).toContain('About Item 2');
});
