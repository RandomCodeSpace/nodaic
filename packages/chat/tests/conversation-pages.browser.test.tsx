// A history of any length: what it reads, and where it goes.
import { StrictMode, createRef } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type { ConversationPagesControl } from '../src/index.ts';
import {
  App,
  find,
  inOrder,
  isAtEnd,
  item,
  items,
  numbers,
  picture,
  quiet,
  rows,
  scroll,
  seen,
  Server,
  still,
  topOf,
  view,
  wait,
  watchPictures,
  watchRow,
  type Item,
} from './history.tsx';
import { expectNoFaults } from './setup.ts';

test('opens at the end, and nothing scrolls in a picture', async () => {
  await page.viewport(700, 600);
  const from = new Server(5000);
  const places: number[] = [];
  const stop = watchPictures(() => {
    const last = document.querySelector('#m4999');
    if (last?.checkVisibility({ visibilityProperty: true })) places.push(Math.round(topOf(last)));
  });
  await render(<App read={from.read} />);
  await expect.poll(() => rows().length).toBe(24);
  await quiet(from);
  await stop();
  expect(places.length).toBeGreaterThan(5);
  expect(new Set(places).size).toBe(1);
  expect(isAtEnd()).toBe(true);
  expect(numbers()).toEqual(Array.from({ length: 24 }, (_, at) => 4976 + at));
  // The next page is ready, and it is not in the page.
  expect(from.asked).toEqual(['end', 'before m4976']);
  await expectNoFaults();
});

test('a short history fills the window, and a small one reads one time', async () => {
  await page.viewport(700, 600);
  const from = new Server(3);
  const screen = await render(<App read={from.read} start={<p>The first message</p>} />);
  await expect.poll(() => rows().length).toBe(3);
  await quiet(from);
  expect(from.asked).toEqual(['end']);
  await expect.element(page.getByText('The first message')).toBeVisible();
  await screen.unmount();
  // The server gives only two items at a time.
  const slow = new Server(100);
  await render(<App read={(request) => slow.read({ ...request, limit: 2 })} />);
  await expect.poll(() => view().scrollHeight).toBeGreaterThan(view().clientHeight);
  await quiet(slow);
  expect(rows().length).toBeLessThan(24);
  expect(isAtEnd()).toBe(true);
});

/** Looks for one message, also in the other direction. */
const look = (all: readonly Item[]): string | null => {
  const [first, last] = [all[0]?.number ?? 0, all.at(-1)?.number ?? 0];
  return first > 900 ? 'older' : last < 900 ? 'newer' : 'm900';
};

describe('a jump', () => {
  const Chat = createRef<ConversationPagesControl<Item>>;

  test('goes to an old message at once, lights it, and gives it the focus', async () => {
    await page.viewport(700, 600);
    const from = new Server(5000);
    const control = Chat();
    await render(<App read={from.read} control={control} />);
    await quiet(from);
    expect(await control.current?.goTo('m1234')).toBe(true);
    const row = find('#m1234');
    await expect.poll(() => Math.abs(topOf(row) - 12)).toBeLessThanOrEqual(1);
    expect(document.activeElement).toBe(row);
    await expect
      .poll(() => row.querySelector('[data-nd-flash]') ?? row.closest('[data-nd-flash]'))
      .not.toBeNull();
    expect(from.asked).toContain('around m1234');
    expect(inOrder()).toBe(true);
    // The reader goes on in both directions.
    await wait(1000);
    const stop = watchRow(row);
    await quiet(from);
    expect(await stop()).toBeLessThan(0.1);
    await scroll(3000);
    await quiet(from);
    await scroll(3000);
    await quiet(from);
    expect(inOrder()).toBe(true);
    expect(numbers().at(-1)).toBeGreaterThan(1259);
    await expectNoFaults();
  });

  test('reads page after page if the server has no direct way, and the reader can stop it', async () => {
    await page.viewport(700, 600);
    const from = new Server(1000);
    from.around = false;
    const control = Chat();
    await render(<App read={from.read} control={control} />);
    await quiet(from);
    expect(await control.current?.goTo('m640')).toBe(true);
    await expect.poll(() => Math.abs(topOf(find('#m640')) - 12)).toBeLessThanOrEqual(1);
    expect(from.asked.filter((ask) => ask.startsWith('before')).length).toBeLessThanOrEqual(9);
    expect(await control.current?.goTo(look)).toBe(true);
    await expect.poll(() => Math.abs(topOf(find('#m900')) - 12)).toBeLessThanOrEqual(1);
    expect(await control.current?.goTo(() => null)).toBe(false);
    expect(await control.current?.goTo('nowhere')).toBe(false);
    // The person presses "Stop".
    from.time = 100;
    const asked = control.current?.goTo('m1');
    await page.getByRole('button', { name: 'Stop' }).click();
    expect(await asked).toBe(false);
    expect(find('#m900')).toBeTruthy();
    // A turn of the wheel is also a wish to stop.
    const other = control.current?.goTo('m1');
    await scroll(-100);
    expect(await other).toBe(false);
    // A newer jump ends the older one.
    const [old, next] = [control.current?.goTo('m1'), control.current?.goTo('m880')];
    expect(await old).toBe(false);
    expect(await next).toBe(true);
  }, 20_000);

  test('Home goes to the first message, and End to the newest one', async () => {
    await page.viewport(700, 600);
    const from = new Server(700);
    const change = vi.fn<(atEnd: boolean) => void>();
    await render(<App read={from.read} onAtEndChange={change} start={<p>The first message</p>} />);
    await quiet(from);
    view().focus();
    await userEvent.keyboard('{Home}');
    await expect.poll(() => numbers()[0]).toBe(0);
    await quiet(from);
    expect(view().scrollTop).toBe(0);
    await expect.element(page.getByText('The first message')).toBeVisible();
    expect(change).toHaveBeenLastCalledWith(false);
    await userEvent.keyboard('{End}');
    await expect.poll(() => numbers().at(-1)).toBe(699);
    await quiet(from);
    expect(isAtEnd()).toBe(true);
    expect(change).toHaveBeenLastCalledWith(true);
    expect(document.activeElement).toBe(view());
  });

  test('the button to the end drops the old pages', async () => {
    await page.viewport(700, 600);
    const from = new Server(3000);
    const control = Chat();
    await render(<App read={from.read} control={control} />);
    await quiet(from);
    await control.current?.goTo('m100');
    await userEvent.click(page.getByRole('button', { name: 'Go to the newest message' }));
    await expect.poll(isAtEnd).toBe(true);
    await expect.poll(() => numbers().at(-1)).toBe(2999);
    expect(rows().length).toBeLessThanOrEqual(24);
    expect(document.activeElement).toBe(view());
  });
});

describe('the newest items', () => {
  test('come in at the end, and the reader follows them', async () => {
    await page.viewport(700, 600);
    const from = new Server(200);
    const screen = await render(<App read={from.read} live={items(198, 200)} rest={<p>Working</p>} />);
    await quiet(from);
    expect(isAtEnd()).toBe(true);
    for (let end = 201; end < 206; end += 1) {
      await screen.rerender(<App read={from.read} live={items(198, end)} rest={<p>Working</p>} />);
      await picture();
      expect(isAtEnd()).toBe(true);
    }
    // Old ones leave this list, and they are a part of the history.
    await screen.rerender(<App read={from.read} live={items(204, 206)} rest={<p>Working</p>} />);
    expect(numbers().at(-1)).toBe(205);
    expect(inOrder()).toBe(true);
    // The reader goes away from the end, and nothing moves.
    await scroll(-300);
    const row = seen();
    const stop = watchRow(row);
    await screen.rerender(<App read={from.read} live={items(204, 220)} rest={<p>Working</p>} />);
    await wait(200);
    expect(await stop()).toBeLessThan(0.1);
    expect(from.asked[0]).toBe('end');
  });

  test('with a gap after a lost connection, the list reads the end again', async () => {
    await page.viewport(700, 600);
    const from = new Server(200);
    const screen = await render(<App read={from.read} live={items(198, 200)} />);
    await quiet(from);
    from.total = 260;
    await screen.rerender(<App read={from.read} live={items(255, 260)} />);
    await quiet(from);
    expect(inOrder()).toBe(true);
    expect(numbers().at(-1)).toBe(259);
    expect(isAtEnd()).toBe(true);
    // An item that the server never gives does not make an endless loop.
    const asked = from.asked.length;
    await screen.rerender(<App read={from.read} live={[item(9000)]} />);
    await quiet(from);
    expect(from.asked.length).toBeLessThan(asked + 4);
    expect(numbers().at(-1)).toBe(9000);
  });
});

test('after `reload`, items that went away are not there, and the place stays', async () => {
  await page.viewport(700, 600);
  const from = new Server(400);
  const control = createRef<ConversationPagesControl<Item>>();
  await render(<App read={from.read} control={control} />);
  await quiet(from);
  await scroll(-2500);
  await quiet(from);
  const row = seen();
  const next = `m${String(Number(row.id.slice(1)) + 1)}`;
  from.gone = new Set([next, 'm390', 'm395']);
  const stop = watchRow(row);
  control.current?.reload();
  await quiet(from);
  expect(await stop()).toBeLessThan(0.1);
  expect(document.querySelector(`#${next}`)).toBeNull();
  // The first row in view is gone too.
  from.gone.add(row.id);
  control.current?.reload();
  await quiet(from);
  expect(document.querySelector(`#${row.id}`)).toBeNull();
  expect(rows().length).toBeGreaterThan(5);
});

test('coming back shows the same row at the same place', async () => {
  await page.viewport(700, 600);
  const from = new Server(3000);
  const control = createRef<ConversationPagesControl<Item>>();
  let screen = await render(<App read={from.read} memory="one" control={control} />);
  await quiet(from);
  await control.current?.goTo('m500');
  await wait(1100);
  await scroll(-333);
  await quiet(from);
  const [row, top] = [seen().id, topOf(seen())];
  // A different conversation, and back.
  await screen.rerender(<App read={from.read} memory="two" control={control} />);
  await quiet(from);
  expect(isAtEnd()).toBe(true);
  await screen.rerender(<App read={from.read} memory="one" control={control} />);
  await quiet(from);
  expect(Math.abs(topOf(find(`#${row}`)) - top)).toBeLessThan(1);
  control.current?.toEnd();
  await expect.poll(isAtEnd).toBe(true);
  await screen.unmount();
  screen = await render(<App read={from.read} memory="one" />);
  await quiet(from);
  expect(isAtEnd()).toBe(true);
  // Near the end is a place too.
  await userEvent.wheel(view(), { delta: { y: -20 } });
  await still();
  await quiet(from);
  const near = topOf(find('#m2999'));
  expect(isAtEnd()).toBe(false);
  await screen.unmount();
  await render(<App read={from.read} memory="one" />);
  await quiet(from);
  expect(Math.abs(topOf(find('#m2999')) - near)).toBeLessThan(1);
});

describe('a server with a fault', () => {
  test('the person can try again at each place', async () => {
    await page.viewport(700, 600);
    const from = new Server(300);
    from.fails = true;
    await render(<App read={from.read} />);
    const again = page.getByRole('button', { name: 'Try again' });
    await expect.element(again).toBeVisible();
    from.fails = false;
    await again.click();
    await expect.poll(() => rows().length).toBe(24);
    await quiet(from);
    from.fails = true;
    // The page that was ready comes in, and the next one fails.
    await scroll(-900);
    await scroll(-9000);
    await scroll(-9000);
    await expect.element(again).toBeVisible();
    const asked = from.asked.length;
    await quiet(from);
    expect(from.asked.length).toBe(asked);
    from.fails = false;
    await again.click();
    await quiet(from);
    expect(inOrder()).toBe(true);
    await expectNoFaults();
  });

  test('a read that never ends fails, and the person can try again', async () => {
    await page.viewport(700, 600);
    // The limit is ten seconds. A test must not wait so long.
    const real = window.setTimeout.bind(window);
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the type also has the one of Node
    vi.spyOn(window, 'setTimeout').mockImplementation(((run: () => void, time?: number) =>
      real(run, time === 10_000 ? 100 : time)) as typeof window.setTimeout);
    const from = new Server(300);
    from.close();
    await render(<App read={from.read} />);
    const again = page.getByRole('button', { name: 'Try again' });
    await expect.element(again).toBeVisible();
    expect(from.signals[0]?.aborted).toBe(true);
    from.gate = Promise.resolve();
    await again.click();
    await expect.poll(() => rows().length).toBe(24);
    vi.restoreAllMocks();
  });

  test('a jump that finds nothing leaves the reader at the end, and no read is without an end', async () => {
    await page.viewport(700, 600);
    const from = new Server(300);
    from.around = false;
    const control = createRef<ConversationPagesControl<Item>>();
    const same: Item[] = items(270, 290);
    let stuck = false;
    await render(
      <App
        read={async (request) =>
          stuck && request.before ? { items: same, older: true, newer: true } : from.read(request)
        }
        control={control}
      />,
    );
    await quiet(from);
    stuck = true;
    expect(await control.current?.goTo('nowhere')).toBe(false);
    expect(isAtEnd()).toBe(true);
    await expect
      .element(page.getByRole('button', { name: 'Go to the newest message' }))
      .not.toBeInTheDocument();
  });

  test('an old answer after a change of the conversation has no effect', async () => {
    await page.viewport(700, 600);
    const [slow, quick] = [new Server(900), new Server(50)];
    slow.time = 200;
    const screen = await render(<App read={slow.read} memory="slow" />);
    await screen.rerender(<App read={quick.read} memory="quick" />);
    await wait(400);
    expect(numbers().at(-1)).toBe(49);
    expect(slow.signals.every(({ aborted }) => aborted)).toBe(true);
  });
});

test('in the strict mode of React, it works the same', async () => {
  await page.viewport(700, 600);
  const from = new Server(500);
  await render(
    <StrictMode>
      <App read={from.read} />
    </StrictMode>,
  );
  await quiet(from);
  expect(isAtEnd()).toBe(true);
  await scroll(-2000);
  await quiet(from);
  expect(inOrder()).toBe(true);
  expect(rows().length).toBeGreaterThan(24);
});
