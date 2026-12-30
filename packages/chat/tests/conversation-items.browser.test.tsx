// Items of a long history that are no simple rows: closed groups, messages on their way, and a phone of Apple.
import { createRef, useState, type ReactElement } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Composer,
  ConversationPages,
  Message,
  MessageRail,
  type ConversationPagesControl,
} from '../src/index.ts';
import {
  App,
  find,
  inOrder,
  isAtEnd,
  items,
  numbers,
  picture,
  quiet,
  rows,
  scroll,
  seen,
  Server,
  topOf,
  view,
  wait,
  watchRow,
  type Item,
} from './history.tsx';
import { expectNoFaults } from './setup.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

const Group = ({ all }: { all: readonly Item[] }): ReactElement => {
  const [open, setOpen] = useState(false);
  return (
    <div data-nd-items={all.map(({ id }) => id).join(' ')} data-group={all[0]?.id}>
      <button type="button" onClick={() => setOpen(!open)}>
        {all.length} steps
      </button>
      {open ? all.map(({ id, number }) => <p key={id} id={id}>{`Step ${String(number)}`}</p>) : null}
    </div>
  );
};
/** Each tenth item is a message, and the nine after it are one closed group. */
const groups = (all: readonly Item[]): ReactElement[] => {
  const parts: Item[][] = [];
  for (const each of all) {
    const last = parts.at(-1);
    if (each.number % 10 < 2 || !last) parts.push([each]);
    else last.push(each);
  }
  return parts.map((part) => {
    const [first] = part;
    if (!first) throw new Error('No item');
    return first.number % 10 === 0 ? (
      <Message key={first.id} id={first.id} from="user">
        <p>Question {first.number}</p>
      </Message>
    ) : (
      // The first item of a group changes when an older page comes in, but not its last one.
      <Group key={`g${String(Math.floor(first.number / 10))}`} all={part} />
    );
  });
};

describe('closed groups', () => {
  test('are small, so more items stay in the page, and nothing is read again and again', async () => {
    await page.viewport(700, 600);
    const from = new Server(3000);
    await render(
      <div className="box">
        <ConversationPages<Item> read={from.read}>{groups}</ConversationPages>
      </div>,
    );
    await quiet(from);
    expect(view().scrollHeight).toBeGreaterThan(view().clientHeight);
    expect(isAtEnd()).toBe(true);
    for (let turn = 0; turn < 4; turn += 1) {
      const open = from.close();
      await scroll(-900);
      const row = [...document.querySelectorAll<HTMLElement>('.nd-message')].find((each) => topOf(each) >= 0);
      if (!row) throw new Error('No row');
      const stop = watchRow(row);
      open();
      await quiet(from);
      expect(await stop()).toBeLessThan(0.1);
    }
    expect(new Set(from.asked).size).toBe(from.asked.length);
  }, 15_000);

  test('a jump into a closed group goes to the group', async () => {
    await page.viewport(700, 600);
    const from = new Server(3000);
    const control = createRef<ConversationPagesControl<Item>>();
    await render(
      <div className="box">
        <ConversationPages<Item> read={from.read} control={control}>
          {groups}
        </ConversationPages>
      </div>,
    );
    await quiet(from);
    expect(await control.current?.goTo('m1505')).toBe(true);
    const group = find('[data-nd-items~="m1505"]');
    await expect.poll(() => Math.abs(topOf(group) - 12)).toBeLessThanOrEqual(1);
  });
});

test('a message on its way gets its real id, and its element stays', async () => {
  await page.viewport(700, 600);
  const from = new Server(100);
  const Chat = ({ live }: { live: readonly Item[] }): ReactElement => (
    <div className="box">
      <ConversationPages<Item> read={from.read} live={live}>
        {(all) =>
          all.map(({ id, key, number }) => (
            <Message key={key ?? id} id={id} from="user">
              Message {number}
            </Message>
          ))
        }
      </ConversationPages>
    </div>
  );
  const screen = await render(<Chat live={items(99, 100)} />);
  await quiet(from);
  await screen.rerender(<Chat live={[...items(99, 100), { id: 'new', key: 'a', number: 100 }]} />);
  const row = find('#new');
  expect(isAtEnd()).toBe(true);
  await screen.rerender(<Chat live={[...items(99, 100), { id: 'm100', key: 'a', number: 100 }]} />);
  expect(row.isConnected).toBe(true);
  expect(row.id).toBe('m100');
  await screen.rerender(<Chat live={[{ id: 'm100', key: 'a', number: 100 }, ...items(101, 103)]} />);
  await picture();
  expect(numbers().slice(-5)).toEqual([98, 99, 100, 101, 102]);
  expect(isAtEnd()).toBe(true);
});

test('the rail reads a message that is not in the page', async () => {
  await page.viewport(1000, 600);
  const from = new Server(1000);
  const own = Array.from({ length: 100 }, (_, index) => ({ id: `m${String(index * 10)}`, text: 'Why?' }));
  await render(<App read={from.read} rail={<MessageRail messages={own} />} />);
  const slider = page.getByRole('slider');
  await expect.element(slider).toBeVisible();
  find('[role="slider"]').focus();
  await userEvent.keyboard('{Home}{ArrowDown}{ArrowDown}{Enter}');
  await expect.poll(() => document.querySelector('#m20')).not.toBeNull();
  await expect.poll(() => Math.abs(topOf(find('#m20')) - 12)).toBeLessThanOrEqual(1);
  // The person can go on with the keys.
  expect(document.activeElement).toBe(slider.element());
  await expect.poll(() => slider.element().getAttribute('aria-valuenow')).toBe('3');
  await expectNoFaults();
});

test('a key in the field does nothing in the list', async () => {
  await page.viewport(700, 600);
  const from = new Server(1000);
  await render(<App read={from.read} dock={<Composer onSend={() => undefined} />} />);
  await quiet(from);
  await userEvent.click(page.getByRole('textbox'));
  await userEvent.keyboard('{Home}{PageUp} {End}');
  await quiet(from);
  expect(isAtEnd()).toBe(true);
  expect(from.asked).toEqual(['end', 'before m976']);
  // In the list, they move the reader.
  await userEvent.click(view());
  await userEvent.keyboard('{PageUp}{PageUp}');
  await expect.poll(isAtEnd).toBe(false);
  await userEvent.keyboard('{End}');
  await expect.poll(isAtEnd).toBe(true);
});

const sizeOf = ({ number }: Item): number => (number % 30 === 0 ? 3_000_000 : 1000);

test('one very large item, and a server that gives only a few', async () => {
  await page.viewport(700, 600);
  const from = new Server(400);
  let most = 0;
  await render(<App read={(request) => from.read({ ...request, limit: 9 })} sizeOf={sizeOf} />);
  await quiet(from);
  for (let turn = 0; turn < 14; turn += 1) {
    await scroll(-900);
    await quiet(from);
    most = Math.max(most, rows().length);
    expect(inOrder()).toBe(true);
  }
  expect(numbers()[0]).toBeLessThan(330);
  expect(most).toBeLessThan(130);
}, 20_000);

const finger = (type: string, y: number): void => {
  const event = new Event(type, { bubbles: true });
  Object.defineProperty(event, 'touches', { value: type === 'touchend' ? [] : [{ clientY: y }] });
  view().dispatchEvent(event);
};

describe('a phone of Apple', () => {
  test('no script scrolls and no page comes in while a finger is down', async () => {
    await page.viewport(390, 600);
    const real = CSS.supports.bind(CSS);
    vi.spyOn(CSS, 'supports').mockImplementation((...args: [string, string?]) =>
      args[0] === '-webkit-touch-callout'
        ? true
        : args[1] === undefined
          ? real(args[0])
          : real(args[0], args[1]),
    );
    const from = new Server(1000);
    await render(<App read={from.read} />);
    await quiet(from);
    expect(isAtEnd()).toBe(true);
    const calls: string[] = [];
    const scrollBy = view().scrollBy.bind(view());
    vi.spyOn(view(), 'scrollBy').mockImplementation((options) => {
      calls.push('scrollBy');
      if (typeof options === 'object') scrollBy(options);
    });
    finger('touchstart', 100);
    finger('touchmove', 300);
    await scroll(-900);
    await scroll(-900);
    finger('touchmove', 500);
    await wait(400);
    const count = rows().length;
    expect(calls).toEqual([]);
    expect(count).toBe(24);
    const row = seen();
    const stop = watchRow(row);
    finger('touchend', 500);
    await wait(60);
    expect(rows().length).toBe(count);
    await expect.poll(() => rows().length).toBeGreaterThan(count);
    await quiet(from);
    expect(await stop()).toBeLessThan(0.1);
  });
});
